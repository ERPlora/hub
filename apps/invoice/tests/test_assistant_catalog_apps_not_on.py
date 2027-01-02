"""What the model gets from the catalog search (``invoice.catalog_item.search``) in a business with Inventory or Services
off: which of the two is not on and whether this person may turn it on, so that it never says the catalog is empty."""



import pytest
from live.context import OperationContext, system_context
from live.operations import get

from apps.invoice.tests.conftest import HUB_DB, A, run
from base.api_keys import KeyCaller, key_permissions
from base.models import Membership
from base.permissions import access_for
from base.tests.test_app_activation import set_rows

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


def not_on(result: dict) -> list[str]:
    return [app["name"] for app in result["apps_not_on"]]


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


def test_a_quote_s_catalog_still_answers_the_same_rows_and_sources():
    set_rows(**INVOICING, staff="on", inventory="on*")
    run("inventory.product.create", {"name": "Lomo", "sku": "LOM", "price": 1210, "tax_category_key": "product.generic"}, system_context(A))
    answer = run("invoice.quote.catalog", {"search": "lomo"})
    assert (answer.sources, [row.description for row in answer.rows]) == (["product"], ["Lomo"])
