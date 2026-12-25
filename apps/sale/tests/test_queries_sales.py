"""The sales list, a sale read alone and its ticket name every tender of a sale, not only the largest one
(SALE-F28, SALE-F29, SALE-F03)."""

import pytest
from django.utils import translation

from apps.sale import paper
from apps.sale.tests.conftest import HUB_DB, ctx_for, run

pytestmark = HUB_DB

#: 5,00 paid with 2,00 in cash and 3,00 by card: the card is the larger tender.
SPLIT = [
    {"method": "cash", "amount": 200, "tendered": 200},
    {"method": "card", "amount": 300},
]


@pytest.fixture
def menu(product):
    product("Menu", "MNU", 500, "restaurant.food")


def charge(key: str, payments: list[dict]):
    return run(
        "sale.sale.complete",
        {"idempotency_key": key, "lines": [{"product": "MNU"}], "payments": payments},
    )


def listed(**params) -> list:
    return run("sale.sale.list", params).rows


def refund(sale, amount: int) -> None:
    allocation = {"payment_id": str(sale.payments[0].id), "amount": amount}
    run("sale.sale.refund", {"sale_id": str(sale.id), "reason": "Cold", "allocations": [allocation]})


def test_each_sale_says_what_it_counts_as_sold_and_the_list_adds_up_to_the_sales_figures(menu):
    """Reports adds up what was sold from this list: a sale refunded in part stays completed, so its total alone would
    count what went back; voided or refunded whole, it sold nothing."""
    whole, in_part, voided, back = (charge(f"sold-key-000{n}", [{"method": "card"}]) for n in range(1, 5))
    refund(in_part, 200)
    refund(back, 500)
    run("sale.sale.void", {"sale_id": str(voided.id), "reason": "Wrong table"})
    sold = {row.id: (row.status, row.revenue) for row in listed()}
    assert sold == {
        whole.id: ("completed", 500),
        in_part.id: ("completed", 300),
        voided.id: ("voided", 0),
        back.id: ("refunded", 0),
    }
    assert sum(revenue for _, revenue in sold.values()) == run("sale.sale.stats", {}).total_revenue == 800


def test_a_sale_paid_with_two_methods_says_both_in_the_order_they_were_taken(menu):
    split = charge("tenders-key-0001", SPLIT)
    (row,) = listed()
    assert (row.id, row.payment_method_name, row.payment_methods) == (split.id, "Cash + Card", ["Cash", "Card"])


def test_the_methods_of_a_split_sale_read_in_the_readers_language(menu):
    charge("tenders-key-0001", SPLIT)
    with translation.override("es"):
        (row,) = run("sale.sale.list", {}, ctx_for(language="es")).rows
    assert row.payment_method_name == "Efectivo + Tarjeta"


def test_a_method_tendered_twice_is_said_once(menu):
    charge("tenders-key-0001", [{"method": "card", "amount": 200}, {"method": "card"}])
    (row,) = listed()
    assert row.payment_method_name == "Card"


def test_a_sale_paid_with_one_method_still_says_just_that_one(menu):
    cash = charge("tenders-key-0001", [{"method": "cash", "tendered": 1000}])
    (row,) = listed()
    assert (row.id, row.payment_method_name) == (cash.id, "Cash")


def test_the_payment_filter_finds_a_split_sale_by_any_of_its_methods(menu):
    split = charge("tenders-key-0001", SPLIT)
    cash = charge("tenders-key-0002", [{"method": "cash", "tendered": 500}])
    card = charge("tenders-key-0003", [{"method": "card"}])
    assert {row.id for row in listed(payment_method_name="Cash")} == {split.id, cash.id}
    assert {row.id for row in listed(payment_method_name="Card")} == {split.id, card.id}


def test_the_payment_filter_finds_a_factory_method_by_the_name_the_list_shows_in_any_language_and_case(menu):
    split = charge("tenders-key-0001", SPLIT)
    cash = charge("tenders-key-0002", [{"method": "cash", "tendered": 500}])
    card = charge("tenders-key-0003", [{"method": "card"}])
    assert {row.id for row in listed(payment_method_name="Efectivo")} == {split.id, cash.id}
    assert {row.id for row in listed(payment_method_name="tarjeta")} == {split.id, card.id}
    assert {row.id for row in listed(payment_method_name=" CARD ")} == {split.id, card.id}
    assert listed(payment_method_name="Transferencia") == []


def test_the_payment_filter_finds_a_method_of_the_business_by_its_name_in_any_case(menu):
    run("sale.payment_method.create", {"name": "Bizum", "type": "other"})
    bizum = charge("tenders-key-0001", [{"method": "Bizum"}])
    charge("tenders-key-0002", [{"method": "card"}])
    assert [row.id for row in listed(payment_method_name="bizum")] == [bizum.id]


def test_a_sale_with_two_tenders_of_the_filtered_method_is_listed_once(menu):
    twice = charge("tenders-key-0001", [{"method": "card", "amount": 200}, {"method": "card"}])
    page = run("sale.sale.list", {"payment_method_name": "Card"})
    assert ([row.id for row in page.rows], page.total) == ([twice.id], 1)


def test_sorting_by_payment_follows_what_the_column_says(menu):
    split = charge("tenders-key-0001", SPLIT)
    cash = charge("tenders-key-0002", [{"method": "cash", "tendered": 500}])
    card = charge("tenders-key-0003", [{"method": "card"}])
    rows = listed(sort="payment_method_name", dir="asc")
    assert [row.id for row in rows] == [card.id, cash.id, split.id]


def test_a_split_sale_read_alone_says_both_methods_too_and_so_does_its_ticket(menu):
    split = charge("tenders-key-0001", SPLIT)
    sale = run("sale.sale.get", {"sale_id": str(split.id)})
    _, ticket = paper.receipt(sale, letterhead={"name": "Bar", "tax_id": "", "lines": []}, footer="", duplicate=False)
    assert (sale.payment_method_name, ticket["payment_method"]) == ("Cash + Card", "Cash + Card")
