"""How the revenue of a period breaks down (INVOICE-F45): the last twelve months, the taxable base by tax rate and the
five customers with the most revenue, from the same documents as the revenue itself. The records are sealed in
VeriFactu's testing environment and never sent: nothing here leaves the machine."""

import datetime as dt

import pytest

from apps.invoice.tests.conftest import HUB_DB, run
from apps.invoice.tests.manual import line, manual

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]

DEC_18 = ("Europe/Madrid", dt.datetime(2026, 12, 18, 11, 0, tzinfo=dt.UTC))


def breakdown(period="this_month"):
    return run("invoice.invoice.revenue_breakdown", {"period": period}).model_dump(mode="json")


def nif(number: int) -> str:
    return f"{number:08}{'TRWAGMYFPDXBNJZSQVHLCKE'[number % 23]}"


def invoice(day: str, price: int, rate="21", name="Talleres Pérez SL", tax_id="B12345674"):
    return manual(issue_date=day, customer_name=name, customer_tax_id=tax_id, lines=[line(price, rate)])


def ticket(day: str, price: int, rate="10", name=""):
    return run("invoice.invoice.create", {"series_code": "TICKET", "issue_date": day, "customer_name": name, "lines": [line(price, rate)]})


def replaced(day: str, price: int, ticket_name: str, name: str, tax_id: str):
    """A ticket of ``price`` made to ``ticket_name``, then replaced by its full invoice to ``name``: that invoice."""
    number = ticket(day, price, name=ticket_name).number
    recipient = {"customer_name": name, "customer_tax_id": tax_id, "customer_address": "Calle Mayor 1"}
    return run("invoice.invoice.substitute", {"number": number, **recipient}).invoice


def test_the_last_twelve_months_end_with_the_period_s_month(at):
    at(DEC_18)
    invoice("2026-01-20", 1000)
    invoice("2026-06-02", 2000)
    invoice("2026-12-03", 3000)
    answer = breakdown()
    assert [(item["month"], item["base"]) for item in answer["months"]] == [
        ("2026-01-01", 1000),
        *((f"2026-{month:02}-01", 2000 if month == 6 else 0) for month in range(2, 12)),
        ("2026-12-01", 3000),
    ]
    assert breakdown("last_month")["months"][-1] == {"month": "2026-11-01", "base": 0}
    assert breakdown("last_month")["months"][0]["month"] == "2025-12-01"


def test_the_taxable_base_by_rate_comes_from_each_document_s_breakdown_the_highest_rate_first(at):
    at(DEC_18)
    manual(issue_date="2026-12-02", lines=[line(1000, "21"), line(500, "10")])
    ticket("2026-12-03", 300, "10")
    ticket("2026-12-03", 200, "4")
    answer = breakdown()
    assert answer["rates"] == [
        {"rate": "21.00", "base": 1000},
        {"rate": "10.00", "base": 800},
        {"rate": "4.00", "base": 200},
    ]
    assert answer["tax_kind"] == "vat"


def test_the_best_customers_are_five_by_their_revenue_and_a_ticket_names_none(at):
    at(DEC_18)
    best = [("Hotel Mirador", 88000), ("Café Plaza", 50000), ("Catering Ruiz", 40500), ("Hostal Brisa", 35000), ("Bar Olivos", 25000), ("Bar Pepe", 100)]
    for number, (name, price) in enumerate(best, start=1):
        invoice("2026-12-04", price, name=name, tax_id=nif(number))
    ticket("2026-12-04", 99000)
    mirador = invoice("2026-12-05", 60000, name="Hotel Mirador", tax_id=nif(1))
    run("invoice.invoice.rectify", {"number": mirador.number, "reason": "Wrong amount"})
    assert breakdown()["customers"] == [
        {"name": "Hotel Mirador", "base": 88000},
        {"name": "Café Plaza", "base": 50000},
        {"name": "Catering Ruiz", "base": 40500},
        {"name": "Hostal Brisa", "base": 35000},
        {"name": "Bar Olivos", "base": 25000},
    ]


def test_two_customer_cards_with_the_same_name_are_two_customers(at, customer):
    at(DEC_18)
    first = customer("María García", tax_id=nif(1), address="Calle Sol 5")
    second = customer("María García", tax_id=nif(2), address="Calle Luna 3")
    run("invoice.invoice.create", {"customer_id": str(first.id), "issue_date": "2026-12-03", "lines": [line(90000)]})
    run("invoice.invoice.create", {"customer_id": str(second.id), "issue_date": "2026-12-04", "lines": [line(70000)]})
    assert breakdown()["customers"] == [{"name": "María García", "base": 90000}, {"name": "María García", "base": 70000}]


def test_a_card_whose_name_and_tax_id_change_is_one_customer_under_its_latest_name(at, customer):
    at(DEC_18)
    card = customer("Talleres Bernat, S.L.", tax_id="B12345674", address="Calle Sol 5")
    run("invoice.invoice.create", {"customer_id": str(card.id), "issue_date": "2026-12-03", "lines": [line(90200)]})
    run("customer.customer.update", {"id": str(card.id), "name": "Bernat Motor, S.L.", "tax_id": nif(5)})
    at(("Europe/Madrid", dt.datetime(2026, 12, 18, 12, 0, tzinfo=dt.UTC)))
    run("invoice.invoice.create", {"customer_id": str(card.id), "issue_date": "2026-12-03", "lines": [line(50000)]})
    invoice("2026-12-05", 30000, name="Talleres Bernat, S.L.", tax_id=nif(3))
    assert breakdown()["customers"] == [
        {"name": "Bernat Motor, S.L.", "base": 140200},
        {"name": "Talleres Bernat, S.L.", "base": 30000},
    ]


def test_without_a_card_the_tax_id_tells_the_customer_and_without_it_the_name(at):
    at(DEC_18)
    invoice("2026-12-02", 20000, name="Talleres Pérez SL")
    invoice("2026-12-03", 30000, name="Talleres Pérez SL", tax_id=nif(4))
    invoice("2026-12-04", 15000, name="Talleres Pérez, S.L.")
    for day, name in (("2026-12-03", "Luis"), ("2026-12-04", "Luis"), ("2026-12-04", "Marta")):
        ticket(day, 4000, name=name)
    assert breakdown()["customers"] == [
        {"name": "Talleres Pérez, S.L.", "base": 35000},
        {"name": "Talleres Pérez SL", "base": 30000},
        {"name": "Luis", "base": 8000},
        {"name": "Marta", "base": 4000},
    ]


def test_a_ticket_replaced_by_its_full_invoice_counts_for_the_invoice_s_customer_in_the_ticket_s_period(at):
    at(DEC_18)
    invoice("2026-12-02", 20000, name="Reformas Lema SL", tax_id=nif(6))
    replaced("2026-11-20", 10000, "", "Reformas Lema, S.L.", nif(6))
    replaced("2026-12-04", 30000, "", "Reformas Lema, S.L.", nif(6))
    assert breakdown()["customers"] == [{"name": "Reformas Lema, S.L.", "base": 50000}]
    assert breakdown("last_month")["customers"] == [{"name": "Reformas Lema, S.L.", "base": 10000}]


def test_a_ticket_made_to_one_name_and_invoiced_to_another_counts_for_the_invoice_until_it_is_rectified(at):
    at(DEC_18)
    full = replaced("2026-12-04", 30000, "Marta Ruiz", "Reformas Lema, S.L.", nif(6))
    assert breakdown()["customers"] == [{"name": "Reformas Lema, S.L.", "base": 30000}]
    run("invoice.invoice.rectify", {"number": full.number, "reason": "Wrong amount"})
    assert breakdown()["customers"] == []


def test_an_empty_period_has_twelve_empty_months_and_nothing_else(at):
    at(DEC_18)
    answer = breakdown("this_quarter")
    assert (answer["date_from"], answer["up_to"]) == ("2026-10-01", "2026-12-18")
    assert [item["base"] for item in answer["months"]] == [0] * 12
    assert (answer["rates"], answer["customers"]) == ([], [])


def test_the_base_by_rate_is_added_up_by_the_database_never_document_by_document(at, monkeypatch):
    """A year has thousands of tickets and the report reads it again on every invoice issued: each document's breakdown
    never travels to Python, only one row per rate."""
    from django.db.models import QuerySet

    at(DEC_18)
    ticket("2026-12-03", 300, "10")
    ticket("2026-12-04", 200, "10")
    real = QuerySet.values_list

    def values_list(self, *fields, **options):
        assert "tax_breakdown" not in fields, "each document's breakdown was read in Python"
        return real(self, *fields, **options)

    monkeypatch.setattr(QuerySet, "values_list", values_list)
    assert breakdown()["rates"] == [{"rate": "10.00", "base": 500}]


def test_documents_that_can_hold_nothing_have_no_rates():
    from apps.invoice.models import Invoice
    from apps.invoice.queries.revenue_breakdown import _rates

    assert _rates(Invoice.objects.none()) == []
