"""The card of a charge through the assistant (``sale.sale.complete``): how much it charges and how, as the charge
sheet's button says it («Cobrar 1,50 €» in cash), never «Payments: 1 item» nor the check's version, which only the
charge sheet needs (hub#2279). The total is the server's, as its preview values it for whoever asks; a tender without
an amount pays what the others leave, and none at all is cash for the whole, as the charge takes it.
"""

import pytest
from live.assistant import NAMED
from live.errors import Conflict
from live.operations import get

from apps.sale.tests.conftest import HUB_DB, ctx_for, pay_with, run, voucher
from base import cards

pytestmark = HUB_DB

KEY = "card-attempt-0001"
CHARGES = ("sale.sale.complete", "sale.sale.complete_over_limit")


def drawn(arguments: dict, language: str = "es", write: str = "sale.sale.complete", ctx=None) -> dict:
    return cards.card(
        get(write), {"idempotency_key": KEY, **arguments}, language, ctx or ctx_for(language=language)
    )


def card_fields(arguments: dict, language: str = "es", write: str = "sale.sale.complete", ctx=None) -> dict:
    return {field["name"]: field for field in drawn(arguments, language, write, ctx)["fields"]}


def money(cents: int) -> dict:
    return {"kind": "money", "value": cents}


@pytest.fixture
def espresso(product):
    return product("Espresso", "ESP", 150, "restaurant.drink")


@pytest.fixture
def check(espresso, product):
    tonic = product("Tonic", "TON", 250, "restaurant.drink")
    return run(
        "sale.order.open",
        {"label": "Table 4", "lines": [{"product_id": str(espresso.id)}, {"product_id": str(tonic.id)}]},
    )


@pytest.mark.parametrize("write", CHARGES)
@pytest.mark.parametrize(("language", "cash"), [("es", "Efectivo"), ("en", "Cash")])
def test_a_counter_sale_in_cash_says_its_total_and_that_cash_pays_it(espresso, write, language, cash):
    shown = card_fields(
        {"lines": [{"product_id": str(espresso.id)}], "payments": [{"method": "cash"}]}, language, write
    )
    assert list(shown) == ["lines", "total", "payments"]
    assert (shown["total"]["kind"], shown["total"]["value"]) == ("money", 150)
    payments = shown["payments"]
    assert (payments["kind"], payments["value"], payments.get(NAMED)) == (
        "list",
        [{"method": cash, "amount": money(150)}],
        True,
    )


@pytest.mark.parametrize(("language", "labels"), [("es", ("Total", "Pagos")), ("en", ("Total", "Payments"))])
def test_the_total_and_the_payments_are_named_in_the_persons_language(espresso, language, labels):
    shown = card_fields({"lines": [{"product_id": str(espresso.id)}]}, language)
    assert (shown["total"]["label"], shown["payments"]["label"]) == labels


def test_a_charge_that_names_no_tender_says_cash_for_the_whole_as_the_charge_takes_it(espresso):
    shown = card_fields({"lines": [{"product_id": str(espresso.id)}, {"product_id": str(espresso.id)}]})
    assert shown["total"]["value"] == 300
    assert shown["payments"]["value"] == [{"method": "Efectivo", "amount": money(300)}]


def test_a_check_says_what_it_comes_to_and_not_its_version(check):
    shown = card_fields(
        {"order_id": str(check.id), "order_version": check.version, "payments": [{"method": "efectivo"}]}
    )
    assert list(shown) == ["order_id", "total", "payments"]
    assert shown["total"]["value"] == 400
    assert shown["payments"]["value"] == [{"method": "Efectivo", "amount": money(400)}]


def test_a_partial_charge_says_what_those_lines_come_to(check):
    espresso_line = next(line for line in check.lines if line.name == "Espresso")
    shown = card_fields(
        {"order_id": str(check.id), "line_ids": [str(espresso_line.id)], "payments": [{"method": "card"}]}
    )
    assert shown["total"]["value"] == 150
    assert shown["payments"]["value"] == [{"method": "Tarjeta", "amount": money(150)}]


def test_a_split_says_each_tender_and_the_one_without_an_amount_pays_the_rest(check):
    shown = card_fields(
        {"order_id": str(check.id), "payments": [{"method": "card", "amount": 100}, {"method": "cash"}]}
    )
    assert shown["payments"]["value"] == [
        {"method": "Tarjeta", "amount": money(100)},
        {"method": "Efectivo", "amount": money(300)},
    ]


@pytest.mark.parametrize(("language", "labels"), [("es", ("Entregado", "Cambio")), ("en", ("Tendered", "Change"))])
def test_cash_handed_over_says_what_was_handed_over_and_the_change(check, language, labels):
    """«Me da un billete de 50 y otro de 20»: the card said «Pagos: Efectivo · 60,80 €», without what was handed over
    nor the change, which the charge sheet shows under its tenders and the answer only said afterwards."""
    shown = card_fields({"order_id": str(check.id), "payments": [{"method": "cash", "tendered": 2000}]}, language)
    assert list(shown) == ["order_id", "total", "payments", "tendered_total", "change_total"]
    assert (shown["tendered_total"]["label"], shown["change_total"]["label"]) == labels
    assert (shown["tendered_total"]["kind"], shown["tendered_total"]["value"]) == ("money", 2000)
    assert (shown["change_total"]["kind"], shown["change_total"]["value"]) == ("money", 1600)


def test_the_change_comes_out_of_the_cash_part_of_a_split(check):
    shown = card_fields(
        {"order_id": str(check.id), "payments": [{"method": "card", "amount": 100}, {"method": "cash", "tendered": 500}]}
    )
    assert (shown["tendered_total"]["value"], shown["change_total"]["value"]) == (500, 200)


def test_cash_handed_over_exactly_says_no_change(check):
    shown = card_fields({"order_id": str(check.id), "payments": [{"method": "cash", "tendered": 400}]})
    assert (shown["tendered_total"]["value"], shown["change_total"]["value"]) == (400, 0)


def test_cash_that_does_not_cover_it_says_what_was_handed_over_and_no_change(check):
    """Short of the total, the charge refuses it («Lo entregado no cubre el total»): the card says what was handed
    over, so the person sees it, and no change is made up."""
    shown = card_fields({"order_id": str(check.id), "payments": [{"method": "cash", "tendered": 300}]})
    assert shown["tendered_total"]["value"] == 300
    assert "change_total" not in shown


def test_what_was_handed_over_with_a_card_says_nothing(check):
    """Only cash gives change: any other method charges exactly its amount, as the charge does."""
    shown = card_fields({"order_id": str(check.id), "payments": [{"method": "card", "tendered": 2000}]})
    assert ("tendered_total" in shown, "change_total" in shown) == (False, False)


def test_a_method_the_charge_does_not_find_gives_no_change(check):
    """Words that are no method of the business: the charge refuses them, and the card takes nothing as cash."""
    shown = card_fields({"order_id": str(check.id), "payments": [{"method": "trueque", "tendered": 2000}]})
    assert shown["payments"]["value"][0]["method"] == "trueque"
    assert ("tendered_total" in shown, "change_total" in shown) == (False, False)


def test_cash_whose_part_cannot_be_told_says_what_was_handed_over_and_no_change(check):
    """Two tenders without an amount do not add up: what the cash pays is not known, so no change comes out of it."""
    payments = [{"method": "card"}, {"method": "cash", "tendered": 2000}]
    shown = card_fields({"order_id": str(check.id), "payments": payments})
    assert shown["tendered_total"]["value"] == 2000
    assert "change_total" not in shown


def test_a_tender_by_its_id_is_said_by_its_name(espresso):
    card = next(row for row in run("sale.payment_method.list", {}).rows if row.type == "card")
    shown = card_fields({"lines": [{"product_id": str(espresso.id)}], "payments": [{"method_id": str(card.id)}]})
    assert shown["payments"]["value"] == [{"method": "Tarjeta", "amount": money(150)}]


def test_tenders_that_do_not_add_up_are_said_as_sent_and_the_charge_refuses_them(check):
    """Two tenders without an amount, or the others paying it all or more: the card says what was sent, each by its
    method, beside the total, so the person sees it does not add up; the charge refuses it on its own."""
    two_open = card_fields({"order_id": str(check.id), "payments": [{"method": "card"}, {"method": "cash"}]})
    assert two_open["payments"]["value"] == [{"method": "Tarjeta"}, {"method": "Efectivo"}]
    over = card_fields({"order_id": str(check.id), "payments": [{"method": "card", "amount": 900}, {"method": "cash"}]})
    assert over["payments"]["value"] == [{"method": "Tarjeta", "amount": money(900)}, {"method": "Efectivo"}]
    paid = card_fields({"order_id": str(check.id), "payments": [{"method": "card", "amount": 400}, {"method": "cash"}]})
    assert paid["payments"]["value"] == [{"method": "Tarjeta", "amount": money(400)}, {"method": "Efectivo"}]


def test_a_method_the_business_does_not_have_is_said_as_said(espresso):
    shown = card_fields({"lines": [{"product_id": str(espresso.id)}], "payments": [{"method": "Bizum"}]})
    assert shown["payments"]["value"] == [{"method": "Bizum", "amount": money(150)}]


def test_what_cannot_be_valued_is_left_as_its_data_say_it_and_the_charge_refuses_it():
    """Nothing to charge (no check, no lines): no total is made up, and the card keeps its data, the method said as the
    one the charge will find."""
    shown = card_fields({"payments": [{"method": "cash"}]})
    assert "total" not in shown
    assert shown["payments"]["value"] == [{"method": "Efectivo"}]


def test_a_check_that_is_not_there_is_not_valued(check):
    """A check this person cannot read, or no longer there: no total is made up; the charge refuses it on its own."""
    shown = card_fields({"order_id": "01a20000-0000-7000-8000-000000000000", "payments": [{"method": "cash"}]})
    assert "total" not in shown
    assert shown["payments"]["value"] == [{"method": "Efectivo"}]


def test_the_yes_is_for_that_total(check, espresso):
    """A line added to the check after the card was drawn changes what it charges: drawn again with the yes, the
    card is another one, and the yes runs nothing (``fingerprint``)."""
    arguments = {"order_id": str(check.id), "payments": [{"method": "cash"}]}
    before = cards.fingerprint(drawn(arguments), [])
    run("sale.order.add_line", {"order_id": str(check.id), "product_id": str(espresso.id)})
    assert cards.fingerprint(drawn(arguments), []) != before


@pytest.fixture
def paid_with_a_voucher(haircut, lucia):
    """Lucía's haircut, its line paid with a session of her voucher: the check comes to 0,00 € (SALE-F27)."""
    opened = run("sale.order.open", {"service_lines": [{"service_id": str(haircut.id)}]})
    return pay_with(opened, opened.lines[0].id, voucher(lucia, haircut))


@pytest.mark.parametrize(
    "payments", [None, [{"method": "cash"}], [{"method": "Efectivo", "tendered": 2000}]], ids=["none", "cash", "handed"]
)
def test_a_charge_a_voucher_pays_whole_says_its_total_and_no_tender(paid_with_a_voucher, lucia, payments):
    """A voucher pays the whole check: the charge takes 0,00 € with no tender, and the card said «Pagos: Efectivo»."""
    arguments = {"order_id": str(paid_with_a_voucher.id), "customer_id": str(lucia.id)}
    shown = card_fields(arguments if payments is None else {**arguments, "payments": payments})
    assert list(shown) == ["order_id", "total", "customer_id"]
    assert (shown["total"]["kind"], shown["total"]["value"]) == ("money", 0)


def test_a_charge_of_the_least_there_is_to_pay_still_says_how_it_is_paid(product):
    """Only nothing to pay goes without a tender: a cent is still charged in cash."""
    sweet = product("Caramelo", "CAR", 1, "restaurant.food")
    shown = card_fields({"lines": [{"product_id": str(sweet.id)}]})
    assert shown["payments"]["value"] == [{"method": "Efectivo", "amount": money(1)}]


@pytest.mark.parametrize(
    ("tender", "said"),
    [
        ({"method": "cash", "amount": 500}, {"method": "Efectivo", "amount": money(500)}),
        ({"method": "card", "extra": 100, "extra_label": "Propina"}, {"method": "Tarjeta"}),
    ],
    ids=["an_amount", "something_added"],
)
def test_a_tender_with_money_for_a_charge_of_nothing_is_said_as_sent(paid_with_a_voucher, tender, said):
    """Money sent for a check that comes to nothing does not add up: the card says it as sent, beside its total of
    0,00 €, and the charge refuses it on its own."""
    shown = card_fields({"order_id": str(paid_with_a_voucher.id), "payments": [tender]})
    assert shown["total"]["value"] == 0
    assert shown["payments"]["value"] == [said]


@pytest.mark.parametrize(
    "payments", [[{"method": "cash"}], [{"method": "Efectivo", "tendered": 2000}]], ids=["cash", "handed"]
)
def test_the_charge_a_voucher_pays_whole_takes_no_tender_as_its_card_says(paid_with_a_voucher, lucia, payments):
    charge = {"idempotency_key": KEY, "order_id": str(paid_with_a_voucher.id), "customer_id": str(lucia.id)}
    sale = run("sale.sale.complete", {**charge, "payments": payments})
    assert (sale.total, sale.payments) == (0, [])


def test_the_charge_refuses_an_amount_sent_where_there_is_nothing_to_pay(paid_with_a_voucher):
    """The card says such a tender as sent because the charge does not take it."""
    charge = {"idempotency_key": KEY, "order_id": str(paid_with_a_voucher.id)}
    with pytest.raises(Conflict) as refusal:
        run("sale.sale.complete", {**charge, "payments": [{"method": "cash", "amount": 500}]})
    assert refusal.value.code == "sale.payments_do_not_match_total"


def test_the_card_of_the_browser_says_the_total_and_the_change_worked_out_by_the_hub(check):
    sent = {"idempotency_key": KEY, "order_id": str(check.id), "payments": [{"method": "cash", "tendered": 1000}]}
    answer = run("base.operation.check", {"operation": "sale.sale.complete", "input": sent})
    said = {field["name"]: field["value"] for field in answer.model_dump(mode="json")["said"]}
    assert (said["total"], said["tendered_total"], said["change_total"]) == (400, 1000, 600)
    assert "idempotency_key" not in said
