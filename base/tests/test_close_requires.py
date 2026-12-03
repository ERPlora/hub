"""``manage.py close_requires``: in every business, what an app on needs and is off goes on, brought along.

Run after a deploy that changes what an app requires: a business that had the app on before that change lacks what it
needs now. The command enters each business by its own database and turns those apps on as turning the app on would
have brought them: on, not chosen, so they take nothing of the plan's limit. ``--dry-run`` lists them and writes
nothing; a second pass finds nothing; a business that is closed, still being prepared, being copied or without a
database of its own is skipped and said, and one that fails or refuses is said and the others go on.

No app requires another it lacks today, so each test sets its own graph of ``requires`` on real apps. Committed, as the
command closes each business's connection when it is done with it (as ``migrate_hubs`` does).
"""

import uuid
from io import StringIO

import pytest
from django.apps import apps
from django.core.management import call_command
from django.core.management.base import CommandError

from base import activation, events
from base.activation import CREATING, OFF, ON, Activation
from base.models.activation import AppActivation
from base.services import close_requires
from base.tenancy.context import use_hub
from base.tenancy.tests import hubs
from base.tests.activation_rows import given, outbox, rows_of
from control.models.hubs import Cluster, Hub, HubDue

COMMITTED = pytest.mark.django_db(databases=hubs.HUB_DATABASES, transaction=True)

#: Task needs Printing; Customer needs nothing.
GRAPH = {"printing": (), "customer": (), "task": ("printing",)}
#: Every app of the graph has its tables in the business's database.
CREATED = tuple(GRAPH)


@pytest.fixture
def graph(monkeypatch):
    monkeypatch.setattr(activation, "module_graph", lambda configs=None: dict(GRAPH))
    return GRAPH


def run(*args: str) -> str:
    out = StringIO()
    call_command("close_requires", *args, stdout=out)
    return out.getvalue()


# ── The rule, without the database ───────────────────────────────────────────────────────────────────────────────

RULE_GRAPH = {
    "tax": (),
    "customer": (),
    "sale": ("tax", "customer"),
    "invoice": ("tax", "customer"),
    "kitchen": ("sale",),
    "task": (),
}


def states(**given: str) -> dict[str, Activation]:
    out = {label: activation.OFF_ROW for label in RULE_GRAPH}
    for label, state in given.items():
        out[label] = Activation(state.rstrip("*"), state.endswith("*"))
    return out


def test_what_an_app_on_needs_and_is_off_goes_on_not_chosen_each_after_what_it_needs():
    current = states(kitchen="on*", customer="on")

    assert close_requires.unmet(current, RULE_GRAPH) == {
        "tax": Activation(ON, False),
        "sale": Activation(ON, False),
    }
    assert list(close_requires.unmet(current, RULE_GRAPH)) == ["tax", "sale"]


def test_an_app_being_set_up_or_that_failed_counts_as_on_and_what_it_needs_too():
    current = states(sale="creating*", tax="failed", customer="on")

    assert close_requires.unmet(current, RULE_GRAPH) == {}
    assert close_requires.unmet(states(invoice="failed*"), RULE_GRAPH) == {
        "tax": Activation(ON, False),
        "customer": Activation(ON, False),
    }


def test_a_business_with_nothing_on_or_with_its_requires_closed_has_nothing_to_turn_on():
    assert close_requires.unmet(states(), RULE_GRAPH) == {}
    assert close_requires.unmet(states(sale="on*", tax="on", customer="on", task="on*"), RULE_GRAPH) == {}


# ── The command, in the businesses' own databases ─────────────────────────────────────────────────────────────────


@COMMITTED
def test_a_dry_run_lists_by_business_what_would_go_on_and_writes_nothing(hub_a, hub_b, graph):
    given(hub_a, created=CREATED, task="on*")
    given(hub_b, created=CREATED, task="on*", printing="on")

    said = run("--dry-run")

    assert "tenant-a: would turn on printing (needed by task)" in said.splitlines()
    assert "tenant-b:" not in said
    assert "dry run" in said.lower()
    assert rows_of(hub_a) == {"printing": (OFF, False), "customer": (OFF, False), "task": (ON, True)}
    assert outbox(hub_a) == []


@COMMITTED
def test_without_a_dry_run_it_goes_on_brought_along_and_no_other_business_hears_of_it(hub_a, hub_b, graph):
    given(hub_a, created=CREATED, task="on*")
    given(hub_b, created=CREATED, task="on*", printing="on")

    said = run()

    assert "tenant-a: turned on printing (needed by task)" in said.splitlines()
    assert rows_of(hub_a) == {"printing": (ON, False), "customer": (OFF, False), "task": (ON, True)}
    assert outbox(hub_a) == [(events.APP_ENABLED, {"app": "printing", "along": []})]
    assert rows_of(hub_b) == {"printing": (ON, False), "customer": (OFF, False), "task": (ON, True)}
    assert outbox(hub_b) == []


@COMMITTED
def test_a_second_pass_finds_nothing_and_writes_nothing(hub_a, graph):
    given(hub_a, created=CREATED, task="on*")
    run()
    before = (rows_of(hub_a), outbox(hub_a))

    said = run()

    assert "tenant-a:" not in said
    assert (rows_of(hub_a), outbox(hub_a)) == before


@COMMITTED
def test_one_whose_tables_the_business_lacks_is_being_set_up_and_the_worker_is_rung(hub_a, graph):
    given(hub_a, created=("task",), task="on*")

    said = run()

    assert "tenant-a: setting up printing (needed by task)" in said.splitlines()
    assert rows_of(hub_a)["printing"] == (CREATING, False)
    assert outbox(hub_a) == [(events.APP_ACTIVATION_REQUESTED, {"app": "printing", "along": []})]
    assert HubDue.objects.filter(hub_id=hub_a.pk).exists()


@COMMITTED
def test_a_closed_business_and_one_without_its_database_are_skipped_and_said_and_the_pass_goes_on(hub_a, hub_b, graph):
    given(hub_a, created=CREATED, task="on*")
    given(hub_b, created=CREATED, task="on*")
    Hub.objects.filter(pk=hub_b.pk).update(status=Hub.Status.CANCELLED)

    said = run()

    assert "tenant-b: skipped, closed (cancelled)" in said.splitlines()
    # The local hubs a and b of every test: ready, without a database of their own.
    assert "a: skipped, no database of its own" in said.splitlines()
    assert rows_of(hub_b)["printing"] == (OFF, False)
    assert rows_of(hub_a)["printing"] == (ON, False)


@COMMITTED
def test_a_business_still_being_prepared_and_one_being_copied_are_skipped_and_said(hub_a, hub_b, graph):
    given(hub_a, created=CREATED, task="on*")
    given(hub_b, created=CREATED, task="on*")
    elsewhere = Cluster.objects.create(name="elsewhere", host="writer-elsewhere.example")
    Hub.objects.filter(pk=hub_a.pk).update(moving_to=elsewhere)
    Hub.objects.filter(pk=hub_b.pk).update(status=Hub.Status.MIGRATING)

    said = run()

    assert "tenant-a: skipped, its database is being copied" in said.splitlines()
    assert "tenant-b: skipped, still being prepared (migrating)" in said.splitlines()
    Hub.objects.filter(pk=hub_a.pk).update(moving_to=None)
    Hub.objects.filter(pk=hub_b.pk).update(status=Hub.Status.READY)
    assert rows_of(hub_a)["printing"] == rows_of(hub_b)["printing"] == (OFF, False)
    assert outbox(hub_a) == outbox(hub_b) == []


@COMMITTED
def test_a_business_whose_database_fails_is_said_the_others_go_on_and_the_run_ends_in_an_error(hub_a, graph):
    given(hub_a, created=CREATED, task="on*")
    broken = uuid.uuid7()
    Hub.objects.create(id=broken, slug="broken", status=Hub.Status.READY, db_name=f"test_gone_{broken.hex}")
    out = StringIO()

    with pytest.raises(CommandError, match="broken"):
        call_command("close_requires", stdout=out)

    assert any(line.startswith("broken: failed") for line in out.getvalue().splitlines())
    assert rows_of(hub_a)["printing"] == (ON, False)


@COMMITTED
def test_an_app_that_refuses_to_go_on_leaves_its_business_as_it_was_and_is_said(hub_a, monkeypatch):
    """VeriFactu never goes on outside Spain (its ``can_enable``): what needs it is not closed there."""
    monkeypatch.setattr(activation, "module_graph", lambda configs=None: {"verifactu": (), "task": ("verifactu",)})
    Hub.objects.filter(pk=hub_a.pk).update(country="PT")
    with use_hub(Hub.objects.get(pk=hub_a.pk)):
        AppActivation.objects.filter(host=hub_a.slug).delete()
        AppActivation.objects.create(host=hub_a.slug, app="task", state=ON, chosen=True)
    out = StringIO()

    with pytest.raises(CommandError, match="tenant-a"):
        call_command("close_requires", stdout=out)

    assert any(line.startswith("tenant-a: refused, base.app_vetoed") for line in out.getvalue().splitlines())
    with use_hub(Hub.objects.get(pk=hub_a.pk)):
        assert not AppActivation.objects.filter(host=hub_a.slug, app="verifactu").exists()



@COMMITTED
def test_a_paid_app_without_its_right_leaves_its_business_as_it_was_and_is_said(hub_a, graph, monkeypatch):
    monkeypatch.setattr(apps.get_app_config("printing"), "premium", True)
    Hub.objects.filter(pk=hub_a.pk).update(state={"modules": []}, state_version=1)
    given(hub_a, created=CREATED, task="on*")
    out = StringIO()

    with pytest.raises(CommandError, match="tenant-a"):
        call_command("close_requires", stdout=out)

    assert any(line.startswith("tenant-a: refused, app_entitlement_blocked") for line in out.getvalue().splitlines())
    assert rows_of(hub_a)["printing"] == (OFF, False)
    assert outbox(hub_a) == []


@COMMITTED
def test_an_app_brought_along_gets_what_the_last_photo_kept_for_it_while_it_was_off(hub_a, monkeypatch):
    from apps.whatsapp_inbox.models.channel import Channel
    from base.tests.test_internal_whatsapp import channel_state

    needs_whatsapp = {"whatsapp_inbox": (), "task": ("whatsapp_inbox",)}
    monkeypatch.setattr(activation, "module_graph", lambda configs=None: dict(needs_whatsapp))
    Hub.objects.filter(pk=hub_a.pk).update(state={"whatsapp": channel_state(1)}, state_version=7)
    given(hub_a, created=("whatsapp_inbox", "task"), task="on*")

    run()

    assert rows_of(hub_a)["whatsapp_inbox"] == (ON, False)
    with use_hub(Hub.objects.get(pk=hub_a.pk)):
        assert Channel.objects.get().version == 7
