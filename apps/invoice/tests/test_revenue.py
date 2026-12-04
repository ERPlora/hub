"""What has come in, in a period (INVOICE-F44, INVOICE-F45): the fiscal documents issued in it, by their issue date. A
rectifying invoice takes off in its own period; a cancelled document counts with the rectification that cancelled it,
so a void nets to nothing; the full invoice that replaces a ticket is not counted again. The figures are compared with
the same stretch of the period before, and the pending ones are those still to be collected. The records are sealed in
VeriFactu's testing environment and never sent: nothing here leaves the machine."""

import datetime as dt

import pytest
from live.errors import PermissionDenied

from apps.invoice.tests.conftest import HUB_DB, ctx_for, run
from apps.invoice.tests.manual import RECIPIENT, line, manual

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]

#: Noon of 18 December 2026 in Madrid.
DEC_18 = ("Europe/Madrid", dt.datetime(2026, 12, 18, 11, 0, tzinfo=dt.UTC))
#: Noon of 10 November 2026 in Madrid.
NOV_10 = ("Europe/Madrid", dt.datetime(2026, 11, 10, 11, 0, tzinfo=dt.UTC))
#: 23:30 of 30 November in UTC: already 1 December in Madrid.
MADRID_NEW_MONTH = ("Europe/Madrid", dt.datetime(2026, 11, 30, 23, 30, tzinfo=dt.UTC))


def revenue(period="this_month", ctx=None):
    return run("invoice.invoice.revenue", {"period": period}, ctx).model_dump(mode="json")


def ticket(day: str, price: int, rate="21"):
    return run("invoice.invoice.create", {"series_code": "TICKET", "issue_date": day, "lines": [line(price, rate)]})


def invoice(day: str, price: int, rate="21"):
    return manual(issue_date=day, lines=[line(price, rate)])


def figures(answer: dict, *names: str) -> dict:
    return {name: answer[name] for name in names}


def test_an_empty_month_is_all_zero_with_no_month_before_to_compare(at):
    at(DEC_18)
    answer = revenue()
    assert figures(answer, "period", "date_from", "date_to", "up_to") == {
        "period": "this_month",
        "date_from": "2026-12-01",
        "date_to": "2026-12-31",
        "up_to": "2026-12-18",
    }
    assert figures(answer, "base", "tax", "total", "invoice_base", "ticket_base", "documents", "average") == dict.fromkeys(
        ("base", "tax", "total", "invoice_base", "ticket_base", "documents", "average"), 0
    )
    assert figures(answer, "pending_amount", "pending_count", "previous", "change") == {
        "pending_amount": 0,
        "pending_count": 0,
        "previous": None,
        "change": None,
    }
    # One cumulative figure per day so far, from the 1st to today.
    assert answer["daily"] == [0] * 18
    assert answer["tax_kind"] == "vat"


def test_only_invoices_count_their_base_tax_and_total_and_the_days_add_up(at):
    at(DEC_18)
    invoice("2026-12-03", 238500)
    invoice("2026-12-10", 10000, rate="10")
    answer = revenue()
    assert figures(answer, "base", "tax", "total", "invoice_base", "ticket_base", "documents", "average") == {
        "base": 248500,
        "tax": 50085 + 1000,
        "total": 288585 + 11000,
        "invoice_base": 248500,
        "ticket_base": 0,
        "documents": 2,
        "average": 124250,
    }
    assert answer["daily"][:3] == [0, 0, 238500]
    assert answer["daily"][9:] == [248500] * 9


def test_only_tickets_count_as_tickets(at):
    at(DEC_18)
    ticket("2026-12-01", 500)
    ticket("2026-12-18", 1500)
    answer = revenue()
    assert figures(answer, "base", "invoice_base", "ticket_base", "documents", "average") == {
        "base": 2000,
        "invoice_base": 0,
        "ticket_base": 2000,
        "documents": 2,
        "average": 1000,
    }


def test_a_rectifying_invoice_takes_off_in_its_own_month(at):
    at(NOV_10)
    original = invoice("2026-11-10", 10000)
    at(DEC_18)
    run("invoice.invoice.rectify", {"number": original.number, "reason": "Returned"})
    december = revenue()
    assert figures(december, "base", "tax", "total", "invoice_base", "documents") == {
        "base": -10000,
        "tax": -2100,
        "total": -12100,
        "invoice_base": -10000,
        "documents": 0,
    }
    # November keeps what it invoiced.
    assert revenue("last_month")["base"] == 10000


def test_a_cancelled_document_and_its_rectification_net_to_nothing(at):
    at(DEC_18)
    kept = invoice("2026-12-18", 5000)
    voided = invoice("2026-12-18", 9000)
    run("invoice.invoice.rectify", {"number": voided.number, "reason": "Voided"})
    assert run("invoice.invoice.get", {"number": voided.number}).status == "cancelled"
    answer = revenue()
    assert figures(answer, "base", "total") == {"base": 5000, "total": 6050}
    assert kept.number != voided.number


def test_the_full_invoice_that_replaces_a_ticket_is_not_counted_again(at):
    at(DEC_18)
    replaced = ticket("2026-12-18", 4000)
    run("invoice.invoice.substitute", {"number": replaced.number, **RECIPIENT})
    answer = revenue()
    assert figures(answer, "base", "ticket_base", "invoice_base", "documents") == {
        "base": 4000,
        "ticket_base": 4000,
        "invoice_base": 0,
        "documents": 1,
    }


def test_the_month_turns_on_the_business_clock_not_utc(at):
    at(MADRID_NEW_MONTH)
    ticket("2026-12-01", 700)
    answer = revenue()
    assert figures(answer, "date_from", "up_to", "base") == {"date_from": "2026-12-01", "up_to": "2026-12-01", "base": 700}


def test_the_month_before_is_compared_over_the_same_days(at):
    at(NOV_10)
    invoice("2026-11-05", 10000)
    invoice("2026-11-10", 5000)
    at(DEC_18)
    invoice("2026-12-02", 12000)
    answer = revenue()
    # Until the 18th of November: both; its whole month, day by day.
    assert answer["previous"]["base"] == 15000
    assert figures(answer["previous"], "date_from", "date_to", "up_to") == {
        "date_from": "2026-11-01",
        "date_to": "2026-11-30",
        "up_to": "2026-11-18",
    }
    assert len(answer["previous"]["daily"]) == 30
    assert answer["previous"]["daily"][3:5] == [0, 10000]
    assert answer["previous"]["daily"][-1] == 15000
    assert answer["change"] == -20


def test_a_month_before_with_nothing_yet_in_its_stretch_has_no_change_to_tell(at):
    at(NOV_10)
    invoice("2026-11-02", 8000)
    at(DEC_18)
    invoice("2026-12-02", 8000)
    answer = revenue()
    assert answer["previous"]["base"] == 8000
    assert answer["change"] == 0
    at(("Europe/Madrid", dt.datetime(2026, 12, 1, 11, 0, tzinfo=dt.UTC)))
    assert revenue()["previous"]["base"] == 0
    assert revenue()["change"] is None


def test_what_is_still_to_be_collected_is_pending_until_it_is_paid(at):
    at(DEC_18)
    unpaid = invoice("2026-12-18", 100000)
    invoice("2026-12-18", 20000)
    ticket("2026-12-18", 500)
    paid = invoice("2026-12-18", 30000)
    run("invoice.invoice.mark_paid", {"number": paid.number})
    answer = revenue()
    # With tax, as it is collected.
    assert figures(answer, "pending_amount", "pending_count") == {"pending_amount": 121000 + 24200 + 605, "pending_count": 3}
    run("invoice.invoice.mark_paid", {"number": unpaid.number})
    assert figures(revenue(), "pending_amount", "pending_count") == {"pending_amount": 24200 + 605, "pending_count": 2}


def test_a_rectified_invoice_is_no_longer_pending(at):
    at(DEC_18)
    voided = invoice("2026-12-18", 9000)
    run("invoice.invoice.rectify", {"number": voided.number, "reason": "Voided"})
    assert figures(revenue(), "pending_amount", "pending_count") == {"pending_amount": 0, "pending_count": 0}


def test_a_quarter_and_a_year_add_up_their_months(at):
    at(NOV_10)
    invoice("2026-11-03", 3000)
    at(DEC_18)
    invoice("2026-12-03", 2000)
    assert figures(revenue("this_quarter"), "date_from", "date_to", "base") == {
        "date_from": "2026-10-01",
        "date_to": "2026-12-31",
        "base": 5000,
    }
    assert figures(revenue("this_year"), "date_from", "base") == {"date_from": "2026-01-01", "base": 5000}


def test_whoever_does_not_see_everyone_s_invoices_cannot_read_the_business_s_revenue(at):
    at(DEC_18)
    with pytest.raises(PermissionDenied):
        revenue(ctx=ctx_for("hub_employee"))
    assert revenue(ctx=ctx_for("hub_accountant"))["base"] == 0
