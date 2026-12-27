"""A cash movement or a count sent again by the same attempt (CASH_REGISTER-F05, F06): the answer of the first was lost
on its way and «Register» sends it again with its key. One record, and the retry gets the one the first made.

And the whole class: every write of the drawer, sent a second time as such a retry sends it, records nothing new. A write
added to the app without its place here fails the first test of the class."""

from contextlib import suppress

import pytest
from django.apps import apps
from live.errors import Conflict
from live.operations import registry

from apps.cash_register.models import Count, Movement
from apps.cash_register.tests.conftest import HUB_DB, events, open_session, run
from base.tests.sent_twice import sent_twice

pytestmark = HUB_DB
KEY = "cash-movement-0190c5a0-0001"
CHANGE = {"type": "in", "amount": 1000, "description": "Change from the bank"}
COUNTED = {"type": "closing", "total": 11000, "notes": "End of the shift"}


def add(**more):
    return run("cash_register.movement.add", {**CHANGE, **more})


def count(**more):
    return run("cash_register.count.add", {**COUNTED, **more})


def expected() -> int:
    return run("cash_register.session.current").session.expected_balance


# ── CASH_REGISTER-F05 A cash movement ────────────────────────────────────────────────────────────────────────────────


def test_the_same_movement_sent_again_gets_the_one_it_recorded():
    open_session(10000)
    first, again = sent_twice("cash_register.movement.add", add, KEY)
    assert again.key == first.key
    assert Movement.objects.count() == 1
    assert expected() == 11000
    assert len(events("cash_register.movement.added")) == 1


def test_the_retry_of_a_cash_out_that_emptied_the_drawer_is_not_refused_as_below_zero():
    open_session(1000)
    out = {"type": "out", "amount": 1000, "description": "To the bank", "attempt_key": KEY}
    first = run("cash_register.movement.add", out)
    assert run("cash_register.movement.add", out).key == first.key
    assert expected() == 0


def test_two_attempts_with_the_same_content_are_two_movements():
    open_session(10000)
    add(attempt_key=KEY)
    add(attempt_key=f"{KEY}-other")
    add()
    add()
    assert Movement.objects.count() == 4
    assert expected() == 14000


def test_its_key_with_other_content_is_refused_and_records_nothing():
    open_session(10000)
    add(attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        add(attempt_key=KEY, amount=2000)
    assert (refused.value.code, refused.value.message) == (
        "cash_register.attempt_key_reused",
        "This movement was already recorded as it was before your latest changes: it is in the session's detail. "
        "Recording again records another one.",
    )
    assert Movement.objects.count() == 1


# ── CASH_REGISTER-F06 A count of the drawer ──────────────────────────────────────────────────────────────────────────


def test_the_same_count_sent_again_gets_the_one_it_recorded():
    open_session(10000)
    first, again = sent_twice("cash_register.count.add", count, KEY)
    assert again.id == first.id
    assert Count.objects.count() == 1
    assert len(events("cash_register.count.added")) == 1


def test_the_key_of_a_count_with_other_content_is_refused_and_records_nothing():
    open_session(10000)
    count(attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        count(attempt_key=KEY, total=12000)
    assert (refused.value.code, refused.value.message) == (
        "cash_register.attempt_key_reused",
        "This count was already recorded as it was before your latest changes: it is in the session's detail. "
        "Recording again records another one.",
    )
    assert Count.objects.count() == 1


# ── Both ─────────────────────────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize(("write", "key"), [(add, "key"), (count, "id")])
def test_the_retry_gets_what_it_recorded_although_the_session_was_closed_meanwhile(write, key):
    open_session(10000)
    first = write(attempt_key=KEY)
    run("cash_register.session.close", {"closing_balance": 11000})
    assert getattr(write(attempt_key=KEY), key) == getattr(first, key)


# ── The class: no write of the drawer records twice ──────────────────────────────────────────────────────────────────


def _nothing():
    return None


def _drawer():
    return run("cash_register.register.create", {"name": "Bar"})


#: Every write of the drawer: what it needs first and, from what that gave, what it sends.
WRITES = {
    "cash_register.movement.add": (open_session, lambda _: {**CHANGE, "attempt_key": KEY}),
    "cash_register.count.add": (open_session, lambda _: {**COUNTED, "attempt_key": KEY}),
    "cash_register.session.open": (_nothing, lambda _: {"opening_balance": 10000}),
    "cash_register.session.close": (open_session, lambda _: {"closing_balance": 10000}),
    "cash_register.session.auto_close": (open_session, lambda _: {}),
    "cash_register.register.create": (_nothing, lambda _: {"name": "Terrace"}),
    "cash_register.register.update": (_drawer, lambda drawer: {"register_id": str(drawer.id), "name": "Terrace"}),
    "cash_register.settings.update": (_nothing, lambda _: {"allow_negative_balance": True}),
}
#: Asked again on purpose: another copy of the report on paper, which the drawer does not keep.
ANOTHER_ON_PURPOSE = {"cash_register.session.print"}


def records() -> dict[str, int]:
    return {model._meta.label: model.objects.count() for model in apps.get_app_config("cash_register").get_models()}


def test_every_write_of_the_drawer_has_its_place_here():
    writes = {name for name, op in registry.items() if name.startswith("cash_register.") and op.kind == "command"}
    assert writes == set(WRITES) | ANOTHER_ON_PURPOSE


@pytest.mark.parametrize("name", sorted(WRITES))
def test_a_write_of_the_drawer_sent_again_as_its_retry_records_nothing_new(name):
    before, sends = WRITES[name]
    data = sends(before())
    run(name, data)
    once = records()
    with suppress(Conflict):  # A refusal of the second one records nothing either.
        run(name, data)
    assert records() == once
