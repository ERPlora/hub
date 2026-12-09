"""A system connected with an API key sells as the screen does (SALE-F01, BASE-F125).

A key that may charge sells a counter sale by its lines: Sales reads the article from Inventory inside the sale, as it
does for a person at the till. That read stays inside the sale: the same key still may not read Inventory by its own
route, a key that may not sell still may not, and a key never reads what its maker may not.
"""

from live.context import Scope

from apps.sale.models.sales import Sale
from apps.sale.tests.conftest import ctx_for, run
from base.api_actions import READ, UPDATE
from base.models import Membership
from base.models.api_keys import ApiKey
from base.permissions import permissions_of_role
from base.tenancy.context import use_hub
from base.tests.roles import a_role, held_by
from base.tests.test_api_keys import HUB_DB, bearer, code, create, get, host, member, post

pytestmark = HUB_DB

MAKER = "saas:1"
SALES = "/sale/sales"
PRODUCTS = "/inventory/products"
KEY_NAME = "Gestoría — facturas"


def coffee(hub) -> None:
    with use_hub(hub):
        data = {"name": "Coffee", "sku": "COF", "price": 150, "tax_category_key": "restaurant.drink"}
        run("inventory.product.create", data, ctx_for(scope=Scope("host", hub.slug)))


def key_of(client, hub, role: str = Membership.Role.OWNER, **scopes) -> dict:
    """A key made by someone with ``role`` on ``hub`` that may do ``scopes`` (all, by default); the client, signed
    out, calls with it."""
    client.force_login(member(hub.slug, role=role, username=MAKER))
    token = create(client, hub, **({"scopes": scopes} if scopes else {}))["token"]
    client.logout()
    return bearer(token)


def sell_a_coffee(client, hub, key: dict | None = None, idempotency_key: str = "key-sale-0001"):
    body = {"idempotency_key": idempotency_key, "lines": [{"product": "COF"}], "payments": [{"method": "card"}]}
    return post(client, host(hub), SALES, body, **(key or {}))


def sales(hub) -> list[tuple[int, str]]:
    with use_hub(hub):
        return list(Sale.objects.values_list("total", "created_by"))


def refused(response) -> tuple[int, str]:
    return response.status_code, code(response)


def test_a_key_of_the_owner_sells_an_article_by_its_line(client, hub_a):
    coffee(hub_a)
    key = key_of(client, hub_a)

    response = sell_a_coffee(client, hub_a, key)

    assert response.status_code == 201, response.content
    assert response.json()["total"] == 150
    assert sales(hub_a) == [(150, f"API · {KEY_NAME}")]


def test_a_key_that_only_sells_still_may_not_read_inventory_by_its_own_route(client, hub_a):
    coffee(hub_a)
    key = key_of(client, hub_a, sale=[READ, UPDATE])

    assert sell_a_coffee(client, hub_a, key).status_code == 201
    assert refused(get(client, host(hub_a), PRODUCTS, **key)) == (403, "base.api_key_scope")


def test_a_key_that_may_not_sell_still_may_not(client, hub_a):
    coffee(hub_a)
    key = key_of(client, hub_a, inventory=[READ], sale=[READ])

    assert refused(sell_a_coffee(client, hub_a, key)) == (403, "base.api_key_scope")
    assert sales(hub_a) == []


def test_a_key_of_a_maker_who_may_not_sell_still_may_not(client, hub_a):
    coffee(hub_a)
    key = key_of(client, hub_a)
    Membership.objects.filter(user__username=MAKER, host=hub_a.slug).update(role=Membership.Role.ACCOUNTANT)

    response = sell_a_coffee(client, hub_a, key)

    assert refused(response) == (403, "permission_denied")
    assert response.json()["error"]["message"] == "You don't have permission to “Take payments”."
    assert sales(hub_a) == []


def test_a_key_never_reads_the_article_when_its_maker_may_not_as_on_the_screen(client, hub_a):
    coffee(hub_a)
    key = key_of(client, hub_a, role=Membership.Role.ADMIN)
    with use_hub(hub_a):
        employee = dict.fromkeys(permissions_of_role(Membership.Role.EMPLOYEE), "on")
        cashier = a_role(**employee, inventory__view_product="off")
        held_by(member(hub_a.slug, role=Membership.Role.ADMIN, username=MAKER), cashier)

    by_key = sell_a_coffee(client, hub_a, key)
    client.force_login(member(hub_a.slug, role=Membership.Role.ADMIN, username=MAKER))
    on_the_screen = sell_a_coffee(client, hub_a, idempotency_key="key-sale-0002")

    for response in (by_key, on_the_screen):
        assert refused(response) == (403, "permission_denied")
        assert response.json()["error"]["message"] == "You don't have permission to “View products”."
    assert sales(hub_a) == []


def test_a_key_made_before_its_maker_was_recorded_sells_as_the_owner_would_and_opens_nothing_more(client, hub_a):
    coffee(hub_a)
    key = key_of(client, hub_a, sale=[READ, UPDATE])
    with use_hub(hub_a):
        ApiKey.objects.update(owner=None)

    assert sell_a_coffee(client, hub_a, key).status_code == 201
    assert refused(get(client, host(hub_a), PRODUCTS, **key)) == (403, "base.api_key_scope")


def test_a_key_sells_only_in_its_own_business(client, hub_a, hub_b):
    coffee(hub_a)
    coffee(hub_b)
    key = key_of(client, hub_a)

    elsewhere = sell_a_coffee(client, hub_b, key)
    at_home = sell_a_coffee(client, hub_a, key)

    assert elsewhere.status_code == 401
    assert at_home.status_code == 201
    assert (sales(hub_a), sales(hub_b)) == ([(150, f"API · {KEY_NAME}")], [])
