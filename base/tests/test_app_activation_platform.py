"""ERPlora's own hub chooses its apps as any business: it starts with every app of the store on (one out of the store,
as in any business, stays off: nobody could turn it off), its owner turns off what it does not use, and what it issues
ERPlora's invoices with (Invoicing, VeriFactu and what they need) is always on and never goes off. A scope that is no
business's keeps every app on.

The business's own rows and refusals are ``test_app_activation.py`` and ``test_app_activation_refusals.py``; ERPlora's
invoices issued while its hub has apps off, ``apps/invoice/tests/test_platform_apps_chosen.py``.
"""

from collections.abc import Iterator
from contextlib import contextmanager

import pytest
from django.apps import apps
from live.context import Scope
from live.errors import AppInactive
from live.meta import module_configs
from live.operations import get

from base import activation, apps_on
from base.home.shown_modules import business_apps
from base.models import Hub
from base.models.activation import AppActivation
from base.queries.apps import AppVetoed
from base.services import hub_registry
from base.tenancy.context import current_hub, use_hub
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.tests.test_app_activation import app_list, by_id, ctx, disable, enable, rows

#: Business A entered for every test with the database.
__all__ = ["in_business_a"]

#: What ERPlora's own hub issues its invoices with, and what they need.
ISSUING = {"invoice", "verifactu", "customer", "tax"}


def out_of_the_store() -> set[str]:
    return {config.label for config in module_configs() if not config.listed}


@pytest.fixture
def erploras_hub(settings):
    """Business A is ERPlora's own hub, as it is today: no row of its own, nothing kept of it."""
    settings.PLATFORM_HUB_SLUG = A.key
    AppActivation.objects.filter(host=A.key).delete()
    activation.forget(A.key)
    return A


def written_from_every_app_off() -> None:
    """The rows ERPlora's own hub wrote before it chose its apps: its first change wrote every app off."""
    AppActivation.objects.bulk_create(
        AppActivation(host=A.key, app=label, state=row.state, chosen=row.chosen)
        for label, row in activation.baseline(activation.module_graph()).items()
    )


def written_from_every_app_of_the_store_on() -> None:
    """The rows its first change writes when it starts from every app of the store on."""
    AppActivation.objects.bulk_create(
        AppActivation(host=A.key, app=label, state=row.state, chosen=row.chosen)
        for label, row in activation.template(business_apps(), activation.module_graph()).items()
    )


def test_what_erploras_own_hub_issues_with_is_what_invoicing_and_verifactu_need():
    graph = activation.module_graph()
    assert {"invoice", "verifactu", *activation.needs(["invoice", "verifactu"], graph)} == ISSUING


@HUB_DB
def test_erploras_own_hub_without_rows_has_every_app_of_the_store_on(erploras_hub):
    graph = activation.module_graph()
    hidden = out_of_the_store()
    assert "demo" in hidden

    assert activation.off_apps(erploras_hub) == hidden
    assert set(graph) - hidden <= apps_on.active_apps(erploras_hub)


def turn_off_with_what_needs_it(app: str) -> None:
    """As its owner does on the Apps screen: first each app it lists as needing ``app``, then ``app``."""
    for other in by_id(app_list())[app]["required_by"]:
        turn_off_with_what_needs_it(other)
    disable(app)


@HUB_DB
@pytest.mark.parametrize("app", ["table", "schedule", "inventory"])
def test_an_app_out_of_the_store_never_keeps_one_its_owner_turns_off_on(erploras_hub, settings, monkeypatch, app):
    """Online orders needs Tables, Schedules and Inventory. Taken out of the store, on in ERPlora's own hub and missing
    from its Apps screen, nobody could turn it off, and they could not go off either."""
    monkeypatch.setattr(apps.get_app_config("online_order"), "listed", False)
    settings.SHOW_UNLISTED_MODULES = False

    turn_off_with_what_needs_it(app)

    assert by_id(app_list())[app]["state"] == "off"
    assert app in activation.off_apps(erploras_hub)


@HUB_DB
def test_its_owner_turns_an_app_off_as_in_any_business_and_the_rest_stays_on(erploras_hub):
    graph = activation.module_graph()

    answer = disable("task")

    assert answer["already"] is False
    assert activation.off_apps(erploras_hub) == out_of_the_store() | {"task"}
    assert "task" not in apps_on.active_apps(erploras_hub)
    # Its first change starts from every app of the store on, not from every app off.
    assert {label for label, row in rows().items() if row.on} == set(graph) - out_of_the_store() - {"task"}
    task_list = get("task.task.list")
    with pytest.raises(AppInactive) as refused:
        task_list(ctx(), task_list.input())
    assert (refused.value.status, refused.value.code) == (404, "app_inactive")


@HUB_DB
def test_turning_an_app_off_changes_what_the_apps_screen_lists(erploras_hub):
    before = app_list()
    on_before = {app["id"] for app in before["apps"] if app["state"] == "on"}
    assert {"tip", "cash_register"} <= on_before

    disable("tip")

    after = app_list()
    shown = by_id(after)
    # Cash register came along only with Tips: it goes off with it.
    assert (shown["tip"]["state"], shown["cash_register"]["state"]) == ("off", "off")
    assert {app["id"] for app in after["apps"] if app["state"] == "on"} == on_before - {"tip", "cash_register"}
    assert after["enabled"] == before["enabled"] - 1


@HUB_DB
@pytest.mark.parametrize("app", ["invoice", "verifactu"])
def test_what_it_issues_erploras_invoices_with_never_goes_off(erploras_hub, app):
    with pytest.raises(AppVetoed) as refused:
        disable(app)

    assert refused.value.code == "base.app_vetoed"
    assert "VeriFactu" in refused.value.message
    assert activation.off_apps(erploras_hub) == out_of_the_store()


@HUB_DB
def test_what_it_issues_with_stays_on_whatever_its_rows_say(erploras_hub):
    """The rows its hub wrote while they were never read (every app off), or any other, never leave it without
    Invoicing and VeriFactu."""
    written_from_every_app_off()

    states = activation.states_of(erploras_hub)

    assert {label for label, row in states.items() if row.on} == ISSUING
    assert ISSUING <= apps_on.active_apps(erploras_hub)


@HUB_DB
def test_erploras_own_hub_is_born_without_rows_so_with_every_app_of_the_store_on(erploras_hub):
    platform = Hub(slug=A.key, is_platform=True, country="ES")

    assert hub_registry.turn_on_born_apps(platform) == []
    assert rows() == {}
    assert activation.off_apps(erploras_hub) == out_of_the_store()


@contextmanager
def database_without(hub_a, *apps: str) -> Iterator[None]:
    """Business A entered with a database the migrator confirmed without the tables of ``apps``."""
    schema = {label: leaf for label, leaf in hub_a.schema_apps.items() if label not in apps}
    Hub.objects.filter(pk=hub_a.pk).update(schema_apps=schema)
    activation.forget(A.key)
    with use_hub(Hub.objects.select_related("cluster").get(pk=hub_a.pk)):
        yield


@pytest.fixture
def made_before_expenses(erploras_hub, hub_a):
    """ERPlora's own hub whose database was made before Expenses came to the store: the migrator confirmed it without
    Expenses' tables, and no deploy adds an app a hub never turned on."""
    with database_without(hub_a, "expense"):
        yield erploras_hub


@HUB_DB
@pytest.mark.parametrize("with_rows", [False, True], ids=["without rows", "rows written from every app on"])
def test_an_app_of_the_store_its_database_lacks_is_off_until_its_owner_turns_it_on(made_before_expenses, with_rows):
    """Counted on, its tasks, its deliveries and its screens would fail on every visit with «Expenses is turned off in
    this business». Off, its owner turns it on as in any business: its tables are made first."""
    if with_rows:
        written_from_every_app_of_the_store_on()

    assert "expense" in activation.off_apps(made_before_expenses)
    assert "expense" not in apps_on.active_apps(made_before_expenses)
    assert by_id(app_list())["expense"]["state"] == "off"
    assert "invoice" in apps_on.active_apps(made_before_expenses)

    answer = enable("expense")

    assert (answer["state"], answer["already"]) == ("creating", False)
    assert rows()["expense"].state == "creating"
    assert activation.states_of(made_before_expenses)["expense"].state == "creating"


@HUB_DB
def test_what_erploras_own_hub_issues_with_stays_on_even_if_its_database_lacks_its_tables(erploras_hub, hub_a):
    with database_without(hub_a, "invoice", "verifactu"):
        assert not activation.has_tables(current_hub(), "invoice")

        assert {"invoice", "verifactu"} <= apps_on.active_apps(erploras_hub)


@HUB_DB
def test_another_business_without_rows_still_has_every_app_off(erploras_hub):
    assert activation.off_apps(Scope("host", "tenant-c")) == frozenset(activation.module_graph())


@pytest.mark.parametrize("scope", [Scope("platform", "registry"), Scope("control", "hubs")])
def test_a_scope_that_is_no_business_has_every_app_on(scope):
    assert activation.states_of(scope) == activation.every_on(activation.module_graph())
    assert activation.off_apps(scope) == frozenset()
    assert activation.creating_apps(scope) == frozenset()
