"""The reads that find a cart or an order as a write of Cart & checkout finds it by the words a person said, for the
assistant's card and the check before it (CART_CHECKOUT-F02, F04, F05, F06, F08, F09, F10, F11, BASE-F97): one that
fits is named in full, several or none are refused as the write refuses them, and each asks the permission of the
writes it checks, never «view carts»."""

import pytest
from live.errors import Conflict, NotFound, PermissionDenied
from live.meta import all_live_app_configs

from .conftest import HUB_DB, make_cart, make_order, run

pytestmark = [HUB_DB, pytest.mark.usefixtures("clock")]

MANAGE = "cart_checkout.manage_cart"
CHECKOUT = "cart_checkout.checkout"
VIEW = "cart_checkout.view_cart"
#: Every permission of the app.
ALL = frozenset(next(c for c in all_live_app_configs() if c.label == "cart_checkout").permissions)


@pytest.fixture
def carts():
    """Ana García's live cart beside her converted one, Ana Pérez's, Luis Gómez's with only an email and the
    anonymous one."""
    make_cart("sess_old", customer_name="Ana García", status="converted")
    return {
        "ana": make_cart("sess_ana", customer_name="Ana García", customer_email="ana@example.com"),
        "perez": make_cart("sess_perez", customer_name="Ana Pérez"),
        "luis": make_cart("sess_luis", customer_email="luis@example.com"),
        "anon": make_cart("anon_1"),
    }


def found_cart(data: dict, permissions=frozenset({MANAGE})) -> dict:
    return run("cart_checkout.cart.find", data, permissions=permissions).model_dump()


def test_a_cart_said_by_its_customer_is_named_by_its_customer_in_full(carts):
    assert found_cart({"customer": "garcía"}) == {
        "id": carts["ana"].id,
        "session_token": "sess_ana",
        "customer": "Ana García",
    }
    assert found_cart({"customer": "LUIS@example.com"})["customer"] == "luis@example.com"


def test_a_cart_said_by_its_session_code_is_that_cart(carts):
    assert found_cart({"session_token": "anon_1"}) == {"id": carts["anon"].id, "session_token": "anon_1", "customer": ""}


def test_its_id_wins_over_the_words_beside_it_as_in_the_write(carts):
    said = {"cart_id": str(carts["luis"].id), "session_token": "sess_ana", "customer": "Ana"}
    assert found_cart(said)["id"] == carts["luis"].id
    assert found_cart({"session_token": "sess_perez", "customer": "Luis"})["id"] == carts["perez"].id


def test_words_several_customers_fit_are_asked_about(carts):
    with pytest.raises(Conflict) as caught:
        found_cart({"customer": "Ana"})
    assert caught.value.code == "cart_checkout.cart_ambiguous"


@pytest.mark.parametrize("said", [{"customer": "Marta"}, {"session_token": "sess_nobody"}])
def test_words_no_cart_fits_are_not_found(carts, said):
    with pytest.raises(NotFound) as caught:
        found_cart(said)
    assert caught.value.code == "cart_checkout.cart_not_found"


@pytest.mark.parametrize("permissions", [{MANAGE}, {CHECKOUT}], ids=["change-carts", "start-orders"])
def test_a_cart_is_found_for_whoever_may_run_a_write_it_checks(carts, permissions):
    assert found_cart({"customer": "garcía"}, frozenset(permissions))["id"] == carts["ana"].id


@pytest.mark.parametrize("permissions", [ALL - {MANAGE, CHECKOUT}, frozenset()], ids=["view-only", "nothing"])
def test_whoever_may_run_none_of_its_writes_finds_no_cart(carts, permissions):
    with pytest.raises(PermissionDenied) as caught:
        found_cart({"customer": "garcía"}, permissions)
    assert caught.value.code == "permission_denied"
    assert "García" not in str(caught.value.message)


@pytest.fixture
def order(carts):
    return make_order(carts["ana"], order_number="OS-20261014-0003")


def found_order(data: dict, permissions=frozenset({CHECKOUT})) -> dict:
    return run("cart_checkout.order.find", data, permissions=permissions).model_dump()


def test_an_order_said_by_its_number_is_that_order_whatever_the_case(order):
    assert found_order({"order_number": "os-20261014-0003"}) == {"id": order.id, "order_number": "OS-20261014-0003"}


def test_an_order_number_no_order_has_is_not_found(order):
    with pytest.raises(NotFound) as caught:
        found_order({"order_number": "OS-20991231-0042"})
    assert caught.value.code == "cart_checkout.order_not_found"


def test_its_id_wins_over_the_number_beside_it(order, carts):
    other = make_order(carts["perez"], order_number="OS-20261014-0004")
    assert found_order({"order_id": str(other.id), "order_number": "OS-20261014-0003"})["id"] == other.id


def test_whoever_may_not_handle_orders_finds_none(order):
    with pytest.raises(PermissionDenied) as caught:
        found_order({"order_number": "OS-20261014-0003"}, ALL - {CHECKOUT})
    assert caught.value.code == "permission_denied"
