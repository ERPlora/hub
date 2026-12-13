"""A write of Cart & checkout that takes a cart or an order by the words a person said shows on its card the one it
found, never only those words: «empty Ana's cart» says «Customer: Ana García», «mark os-20261014-0003 paid» says the
order's number as the Orders list does. The card reads each one as the write will find it, and the write checks it with
that same read before any card: words several carts fit, or none, draw no card and the model asks which one; and the
yes holds only for the cart or the order the card showed (CART_CHECKOUT-F02, F04, F05, F06, F08, F09, F10, F11,
BASE-F97)."""

import dataclasses

import pytest
from live.meta import all_live_app_configs
from live.operations import get

from apps.cart_checkout.models import Cart, Order
from base import assistant
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

from .conftest import HUB_DB, ctx_for, make_cart, make_item, make_order

pytestmark = [HUB_DB, pytest.mark.usefixtures("clock")]

#: What each write sends besides the cart or the order, as the model would.
BESIDES = {
    "cart_checkout.item.add": {"product_ref": "p-9", "product_name": "Mascarilla", "quantity": "1", "unit_price": 900},
    "cart_checkout.order.fail": {"reason": "Card declined"},
}
ON_A_CART = (
    "cart_checkout.cart.clear",
    "cart_checkout.cart.delete",
    "cart_checkout.cart.mark_abandoned",
    "cart_checkout.checkout.initiate",
    "cart_checkout.item.add",
)
ON_AN_ORDER = ("cart_checkout.order.mark_paid", "cart_checkout.order.fail", "cart_checkout.order.complete")
NUMBER = "OS-20261014-0003"
#: Every permission of the app but «view carts», with the Home everyone of the hub sees: what the writes ask for.
WITHOUT_VIEW = frozenset(
    {"base.view_home", *next(c for c in all_live_app_configs() if c.label == "cart_checkout").permissions}
) - {"cart_checkout.view_cart"}


@pytest.fixture
def shop():
    """Ana García's live cart with a line, Ana Pérez's and Luis Gómez's, and an order of Ana's waiting to be paid."""
    ana = make_cart("sess_ana", customer_name="Ana García", customer_email="ana@example.com")
    make_item(ana)
    make_cart("sess_perez", customer_name="Ana Pérez")
    make_cart("sess_luis", customer_name="Luis Gómez")
    return {"ana": ana, "order": make_order(ana, order_number=NUMBER)}


def person(permissions=None, language: str = "en"):
    return dataclasses.replace(ctx_for(permissions=permissions), language=language)


def said(write: str, arguments: dict) -> dict:
    return {**arguments, **BESIDES.get(write, {})}


def card_of(write: str, arguments: dict, language: str = "en", ctx=None) -> dict:
    card = assistant.cards.card(get(write), said(write, arguments), language, ctx or person(language=language))
    return {field["name"]: field["value"] for field in card["fields"]}


@pytest.mark.parametrize("language", ["en", "es"])
@pytest.mark.parametrize("write", ON_A_CART)
def test_a_cart_said_by_its_customer_or_its_code_is_shown_as_the_one_found(shop, write, language):
    """«garcía» is «Ana García»; «sess_ana» is that cart, by its code as the Carts list says it."""
    assert card_of(write, {"customer": "garcía"}, language)["customer"] == "Ana García"
    assert card_of(write, {"session_token": "sess_ana"}, language)["session_token"] == "sess_ana"


def test_with_nobody_at_hand_the_card_says_the_words_as_said(shop):
    """An automation's card has nobody to read the cart or the order as: it says what was said, never leaves it out."""
    said = {
        "cart_checkout.cart.clear": {"session_token": "sess_ana"},
        "cart_checkout.cart.delete": {"customer": "garcía"},
        "cart_checkout.order.complete": {"order_number": NUMBER},
    }
    for write, words in said.items():
        card = assistant.cards.card(get(write), words, "es")
        assert {field["name"]: field["value"] for field in card["fields"]} == words, write


@pytest.mark.parametrize("beside", ["cart_id", "session_token"])
def test_a_customer_said_beside_the_cart_s_id_or_code_is_not_read(shop, beside):
    """The write takes the cart by its id or its code and never reads the customer said beside it: the card says the
    cart, and words that fit no customer («Marta») draw it all the same."""
    which = {"cart_id": str(shop["ana"].id), "session_token": "sess_ana"}[beside]
    shown = card_of("cart_checkout.cart.clear", {beside: which, "customer": "Marta"})
    assert shown == {beside: "sess_ana"}
    plan = turn_as(person(language="es"), call("cart_checkout.cart.clear", {beside: which, "customer": "Marta"}))
    assert plan["confirm"]["operation"] == "cart_checkout.cart.clear"


@pytest.mark.parametrize("write", ON_AN_ORDER)
def test_an_order_said_by_its_number_is_shown_as_the_one_found(shop, write):
    assert card_of(write, {"order_number": "os-20261014-0003"})["order_number"] == NUMBER


@pytest.mark.parametrize("write", ON_A_CART)
def test_words_several_customers_fit_draw_no_card_and_the_model_hears_it(shop, write):
    plan = turn_as(person(language="es"), call(write, said(write, {"customer": "Ana"})))
    no_card_but_the_model_hears(plan, "cart_checkout.cart_ambiguous")


@pytest.mark.parametrize("write", ON_A_CART)
@pytest.mark.parametrize("words", [{"customer": "Marta"}, {"session_token": "sess_nobody"}], ids=["customer", "code"])
def test_words_no_cart_fits_draw_no_card(shop, write, words):
    plan = turn_as(person(language="es"), call(write, said(write, words)))
    no_card_but_the_model_hears(plan, "cart_checkout.cart_not_found")


@pytest.mark.parametrize("write", ON_AN_ORDER)
def test_a_number_no_order_has_draws_no_card(shop, write):
    plan = turn_as(person(language="es"), call(write, said(write, {"order_number": "OS-20991231-0042"})))
    no_card_but_the_model_hears(plan, "cart_checkout.order_not_found")


@pytest.mark.parametrize(
    ("write", "words", "shown"),
    [(write, {"customer": "garcía"}, ("customer", "Ana García")) for write in ON_A_CART]
    + [(write, {"order_number": NUMBER}, ("order_number", NUMBER)) for write in ON_AN_ORDER],
)
def test_whoever_may_run_the_write_without_viewing_carts_gets_its_card(shop, write, words, shown):
    """A role of the business with the permission of the write and not «view carts»: the write runs for them, so its
    card comes out and names what it found."""
    plan = turn_as(person(WITHOUT_VIEW), call(write, said(write, words)))
    assert plan["confirm"]["operation"] == write
    assert shown in [(field["name"], field["value"]) for field in plan["confirm"]["fields"]]


@pytest.mark.parametrize("role", ["hub_employee", "hub_accountant"])
@pytest.mark.parametrize(("write", "words"), [("cart_checkout.cart.delete", {"customer": "garcía"}),
                                              ("cart_checkout.order.mark_paid", {"order_number": NUMBER})])
def test_whoever_may_not_run_the_write_hears_no_name_from_it(shop, role, write, words):
    """The employee only looks and the accountancy firm sees nothing of carts: no card, nothing read, no name heard."""
    plan = turn_as(dataclasses.replace(ctx_for(role), language="es"), call(write, said(write, words)))
    assert (plan["confirm"], plan["pending"]) == (None, [])
    assert "Ana García" not in str(plan)


def test_the_yes_deletes_nothing_when_the_words_fit_another_customer_before_it(shop):
    """«Luis» showed Luis Gómez's cart; before the yes somebody starts a cart for Luis Pérez: the yes deletes neither,
    and the model hears that the words now fit both."""
    done = yes_to_its_card(
        person(language="es"),
        "cart_checkout.cart.delete",
        {"customer": "Luis"},
        meanwhile=lambda: make_cart("sess_luis_2", customer_name="Luis Pérez"),
    )
    assert [(row["outcome"], row["code"]) for row in done["executed"]] == [("error", "cart_checkout.cart_ambiguous")]
    assert Cart.objects.filter(session_token__startswith="sess_luis", deleted_at__isnull=True).count() == 2


def test_the_yes_empties_no_other_cart_given_the_same_code_before_it(shop):
    """«sess_ana» showed Ana García's cart; before the yes that cart is deleted and a new one takes its code: the yes
    empties neither."""

    def another_takes_the_code():
        Cart.objects.filter(pk=shop["ana"].pk).update(deleted_at=shop["ana"].created_at)
        make_item(make_cart("sess_ana", customer_name="Bea López"))

    done = yes_to_its_card(
        person(language="es"), "cart_checkout.cart.clear", {"session_token": "sess_ana"}, meanwhile=another_takes_the_code
    )
    assert done["executed"] == []
    assert Cart.objects.get(session_token="sess_ana", deleted_at__isnull=True).items.count() == 1


def test_the_yes_marks_the_order_it_showed_as_paid(shop):
    """Positive control of the yes: nothing changed meanwhile, the order the card showed is the one marked paid."""
    done = yes_to_its_card(person(language="es"), "cart_checkout.order.mark_paid", {"order_number": NUMBER})
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert Order.objects.get(order_number=NUMBER).status == "paid"
