"""The reads that find what a write of Tips takes by the words a person said, as the write finds it: the sale a new tip
is recorded on and the payment method it was paid with, and the tip an adjustment or a void takes by its sale's number.
One found, several or none; left out, nothing (a tip to the pool has no sale and is in cash); and only whoever may do the
write hears what the words find (hub#3364). A sale's number belongs to one sale, so words fit one sale or none."""

import dataclasses

import pytest
from django.utils import translation
from live.errors import Conflict, NotFound, PermissionDenied

from .conftest import CARD, HUB_DB, add_tip, as_user, charge, ctx_for, run, void

pytestmark = HUB_DB

NOTHING = (None, "")
SALE = "tip.tip.sale"
METHOD = "tip.tip.method"
TIP = "tip.tip.find"


def found(read: str, data: dict, ctx=None) -> tuple:
    answer = run(read, data, ctx)
    return answer.id, answer.name


def refused(read: str, data: dict, ctx=None) -> str:
    with pytest.raises(Conflict) as refusal:
        run(read, data, ctx)
    return refusal.value.code


# ── The sale a tip is recorded on ─────────────────────────────────────────────────────────────────────────────────────


def test_a_sale_said_by_its_number_or_its_id_is_found_with_its_number(coffee):
    sale = charge(payments=CARD)
    assert found(SALE, {"sale": sale.number}) == (sale.id, sale.number)
    assert found(SALE, {"sale_id": str(sale.id), "sale": "20991231-0042"}) == (sale.id, sale.number)


def test_an_employee_finds_the_sale_someone_else_charged_as_the_tip_takes_it(coffee, make_user):
    """The card tip a customer adds on the terminal after paying is recorded by whoever is at hand, also on a sale they
    did not charge and cannot see in Sales."""
    sale = charge(payments=CARD)
    employee = as_user(make_user("bea", role="hub_employee"))
    with pytest.raises(NotFound):
        run("sale.sale.get", {"sale": sale.number}, employee)
    assert found(SALE, {"sale": sale.number}, employee) == (sale.id, sale.number)


def test_no_sale_said_finds_none_as_a_tip_to_the_pool_has_none():
    assert found(SALE, {}) == NOTHING


def test_a_number_no_sale_has_is_not_found(coffee):
    charge(payments=CARD)
    assert refused(SALE, {"sale": "20991231-0042"}) == "tip.sale_not_found"


def test_a_voided_sale_is_refused_as_the_tip_refuses_it(coffee):
    sale = charge(payments=CARD)
    void(sale)
    assert refused(SALE, {"sale": sale.number}) == "tip.sale_voided"


# ── The payment method a tip was paid with ───────────────────────────────────────────────────────────────────────────


def test_a_payment_method_said_by_its_name_or_its_type_is_found_by_its_name_in_the_reader_s_language():
    card_id, name = found(METHOD, {"method": "card"})
    assert name == "Card"
    with translation.override("es"):
        assert found(METHOD, {"method": "Tarjeta"}) == (card_id, "Tarjeta")
    assert found(METHOD, {"method_id": str(card_id), "method": "cash"}) == (card_id, "Card")


def test_words_several_payment_methods_fit_ask_which_one():
    for name in ("Bizum", "PayPal"):
        run("sale.payment_method.create", {"name": name, "type": "other"})
    assert refused(METHOD, {"method": "other"}) == "sale.payment_method_ambiguous"


def test_words_no_payment_method_fits_are_refused():
    assert refused(METHOD, {"method": "bitcoin"}) == "sale.payment_method_not_available"


def test_no_payment_method_said_finds_none_as_a_tip_to_the_pool_is_in_cash():
    assert found(METHOD, {}) == NOTHING


# ── Who hears what the words find ─────────────────────────────────────────────────────────────────────────────────────


def test_only_whoever_may_record_a_tip_hears_what_the_words_of_one_find(coffee):
    """The accountant, with no permission of Tips, and a manager with every other permission of Tips but recording one,
    hear nothing of the sale or the payment method; an employee, who records tips, hears both."""
    sale = charge(payments=CARD)
    all_but_recording = dataclasses.replace(
        ctx_for(), permissions=frozenset({"tip.view_tip", "tip.manage", "tip.manage_settings", "sale.view_sale"})
    )
    for read, data in ((SALE, {"sale": sale.number}), (METHOD, {"method": "card"})):
        for ctx in (ctx_for("hub_accountant"), all_but_recording):
            with pytest.raises(PermissionDenied):
                run(read, data, ctx)
        assert run(read, data, ctx_for("hub_employee")).id is not None


# ── The tip an adjustment or a void takes by its sale's number ───────────────────────────────────────────────────────


def test_the_tip_of_a_sale_said_by_its_number_is_its_one_active_tip(coffee):
    sale = charge(payments=CARD)
    tip = add_tip(200, sale_id=str(sale.id))
    found_tip = run(TIP, {"sale": sale.number})
    assert (found_tip.id, found_tip.sale_number) == (tip.id, sale.number)
    assert run(TIP, {"id": str(tip.id), "sale": "20991231-0042"}).id == tip.id


def test_a_sale_with_two_active_tips_asks_which_one(coffee):
    sale = charge(payments=CARD)
    for amount in (100, 200):
        add_tip(amount, sale_id=str(sale.id))
    assert refused(TIP, {"sale": sale.number}) == "tip.tip_ambiguous"


def test_a_sale_with_no_tip_is_not_found(coffee):
    sale = charge(payments=CARD)
    with pytest.raises(NotFound) as refusal:
        run(TIP, {"sale": sale.number})
    assert refusal.value.code == "tip.tip_not_found"


def test_only_whoever_may_adjust_or_void_a_tip_hears_which_tip_the_words_find(coffee):
    """Whoever only views or records tips, as an employee does, hears nothing; whoever manages them, with no other
    permission of Tips, does."""
    sale = charge(payments=CARD)
    add_tip(200, sale_id=str(sale.id))
    with pytest.raises(PermissionDenied):
        run(TIP, {"sale": sale.number}, ctx_for("hub_employee"))
    managing = dataclasses.replace(ctx_for(), permissions=frozenset({"tip.manage"}))
    assert run(TIP, {"sale": sale.number}, managing).sale_number == sale.number
