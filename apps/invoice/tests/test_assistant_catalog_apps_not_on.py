"""What the model gets from the catalog search (``invoice.catalog_item.search``) in a business with Inventory or Services
off: which of the two is not on and whether this person may turn it on, so that it never says the catalog is empty."""

import json

import pytest
from django.apps import apps
from django.utils import translation
from live import assistant as shared
from live.context import OperationContext, system_context
from live.operations import get

from apps.invoice.tests.conftest import HUB_DB, A, run
from base import activation
from base.api_keys import KeyCaller, key_permissions
from base.models import Membership
from base.models.activation import AppActivation
from base.permissions import access_for
from base.tests.assistant_context import asked, turn
from base.tests.test_app_activation import set_rows
from base.tests.test_services_assistant import call

pytestmark = HUB_DB

SEARCH = "invoice.catalog_item.search"
ENABLE = "base.app.enable"
#: A business born to invoice: neither Inventory nor Services is on.
INVOICING = {"invoice": "on*", "tax": "on", "customer": "on"}
INVENTORY = "Inventario"
SERVICES = "Servicios"
QUESTION = {"role": "user", "content": "¿Hay algún producto llamado Lomo en este negocio?"}


@pytest.fixture
def someone(make_user):
    def with_role(role=Membership.Role.OWNER) -> OperationContext:
        user = make_user("olga", host=A.key, role=role)
        return OperationContext(scope=A, actor=user, permissions=access_for(user, A), language="es")

    return with_role


def heard(ctx: OperationContext) -> dict:
    """The result of the search as the turn gives it to the model."""
    search = call(SEARCH, {"search": "Lomo"})
    plan = turn(ctx, [QUESTION, asked(search)], [search])
    return json.loads(plan["append"][0]["content"])


def not_on(result: dict) -> list[str]:
    return [app["name"] for app in result["apps_not_on"]]


def test_with_both_off_the_model_hears_both_by_name_and_that_the_owner_may_turn_them_on(someone):
    set_rows(**INVOICING)
    result = heard(someone())
    assert (result["sources"], result["rows"]) == ([], [])
    assert not_on(result) == [INVENTORY, SERVICES]
    assert [app["may_turn_on"] for app in result["apps_not_on"]] == [True, True]
    with translation.override("es"):
        summaries = [str(apps.get_app_config(label).summary) for label in ("inventory", "service")]
    assert [app["summary"] for app in result["apps_not_on"]] == summaries


@pytest.mark.parametrize(
    ("on", "source", "off"),
    [("service", "Servicio", INVENTORY), ("inventory", "Producto", SERVICES)],
)
def test_with_only_one_off_the_model_hears_that_one_and_searches_the_other(someone, on, source, off):
    set_rows(**INVOICING, **{"staff": "on", on: "on*"})
    result = heard(someone())
    assert result["sources"] == [source]
    assert not_on(result) == [off]


def test_with_both_on_and_nothing_found_no_app_is_said_to_be_off(someone):
    set_rows(**INVOICING, staff="on", inventory="on*", service="on*")
    result = heard(someone())
    assert (result["sources"], result["rows"], result["apps_not_on"]) == (["Producto", "Servicio"], [], [])


@pytest.mark.parametrize("role", [Membership.Role.MANAGER, Membership.Role.EMPLOYEE])
def test_whoever_may_not_turn_apps_on_hears_they_are_off_and_that_it_is_not_theirs_to_do(someone, role):
    set_rows(**INVOICING)
    result = heard(someone(role))
    assert not_on(result) == [INVENTORY, SERVICES]
    assert [app["may_turn_on"] for app in result["apps_not_on"]] == [False, False]


@pytest.mark.parametrize("role", [Membership.Role.OWNER, Membership.Role.EMPLOYEE])
def test_an_api_key_hears_of_both_as_its_maker_does_and_turns_none_on(make_user, role):
    """A key does not hold what sees the products (it also prints labels), but reads them on the way as its maker."""
    set_rows(**INVOICING)
    user = make_user("olga", host=A.key, role=role)
    held = access_for(user, A)
    allowed = key_permissions(get(SEARCH), held)
    key = KeyCaller(
        key_id="k1", name="Shop", prefix="erpk_live_ab", permissions=allowed, owner="olga", maker_holds=held
    )
    result = run(SEARCH, {}, OperationContext(scope=A, actor=key, permissions=allowed, language="es"))
    assert [(app.name, app.may_turn_on) for app in result.apps_not_on] == [(INVENTORY, False), (SERVICES, False)]


@pytest.mark.parametrize("state", ["on*", "off"])
def test_whoever_may_not_see_the_products_nor_the_services_hears_of_neither_app(state):
    """Turning them on would not give this person their catalog."""
    set_rows(**INVOICING, staff="on", inventory=state, service=state)
    writer = OperationContext(
        scope=A, actor="writer", permissions=frozenset({"base.view_home", "invoice.add_invoice"}), language="es"
    )
    result = heard(writer)
    assert (result["sources"], result["rows"], result["apps_not_on"]) == ([], [], [])


@pytest.mark.parametrize("state", ["creating", "failed"])
def test_an_app_being_set_up_or_that_failed_is_named_and_not_offered_on(someone, state):
    set_rows(**INVOICING, staff="on", inventory="on*", service="on*")
    AppActivation.objects.filter(host=A.key, app="inventory").update(state=state)
    activation.forget(A.key)
    [app] = heard(someone())["apps_not_on"]
    assert (app["name"], app["may_turn_on"]) == (INVENTORY, False)


def test_an_app_turned_on_a_moment_ago_is_never_said_to_be_off(someone, monkeypatch):
    """Which apps are off is kept for a while (``activation.off_apps``); its state is read anew."""
    set_rows(**INVOICING, staff="on", inventory="on*", service="on*")
    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"inventory"}))
    result = heard(someone())
    assert (result["sources"], result["apps_not_on"]) == (["Servicio"], [])


@pytest.mark.parametrize(
    ("role", "offered"), [(Membership.Role.OWNER, True), (Membership.Role.EMPLOYEE, False)]
)
def test_the_search_the_description_asks_for_brings_the_switch_only_to_whoever_may_use_it(someone, role, offered):
    set_rows(**INVOICING)
    look = call("base.assistant.find_tools", {"query": "activar la app Inventario"})
    plan = turn(someone(role), [QUESTION, asked(look)], [look])
    assert (shared.tool_name(ENABLE) in [tool["name"] for tool in plan["tools"]]) is offered


def test_the_description_tells_the_model_what_to_say_of_an_app_not_on():
    assert get(SEARCH).ai["description"].endswith(
        "apps_not_on says which of the two apps is not on in this business, with its name and what it is for: nothing "
        "of it was searched, so say that app keeps its products or services and that it is not on, never "
        "that there are none, that the catalog is empty or that they are created elsewhere. With may_turn_on=true, turn "
        "it on with base.app.enable, which asks the person before it does (search for that tool if you do not have "
        "it). With may_turn_on=false, do not offer it: say that whoever runs the business sees to it in Apps."
    )


def test_a_quote_s_catalog_still_answers_the_same_rows_and_sources():
    set_rows(**INVOICING, staff="on", inventory="on*")
    run("inventory.product.create", {"name": "Lomo", "sku": "LOM", "price": 1210, "tax_category_key": "product.generic"}, system_context(A))
    answer = run("invoice.quote.catalog", {"search": "lomo"})
    assert (answer.sources, [row.description for row in answer.rows]) == (["product"], ["Lomo"])
