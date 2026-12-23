"""A ticket and the full invoice that replaces it, in the Excel of the issued invoices (INVOICE-F24): the file keeps both
rows and adds the sale once, so its columns add up to the figures of the screen it is downloaded from, the Invoices list
(INVOICE-F16) or the income report (INVOICE-F45). The records are sealed in VeriFactu's testing environment and never
sent: nothing here leaves the machine."""

import base64
import datetime as dt
import io
from decimal import Decimal

import pytest
from openpyxl import load_workbook

from apps.invoice.tests.conftest import HUB_DB, ctx_for, run
from apps.invoice.tests.manual import RECIPIENT, line, manual

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]

NOV_20 = ("Europe/Madrid", dt.datetime(2026, 11, 20, 11, 0, tzinfo=dt.UTC))
DEC_5 = ("Europe/Madrid", dt.datetime(2026, 12, 5, 11, 0, tzinfo=dt.UTC))
DECEMBER = {"issue_date_from": "2026-12-01", "issue_date_to": "2026-12-31"}


def ticket(*lines):
    return run("invoice.invoice.create", {"series_code": "TICKET", "lines": list(lines) or [line(2000, "10")]})


def replaced(document):
    """The full invoice the customer of ``document`` asked for."""
    return run("invoice.invoice.substitute", {"number": document.number, **RECIPIENT}).invoice


def rows_of(ctx=None, **filters) -> list[dict]:
    """The rows of the file by header, opened as a spreadsheet program does."""
    out = run("invoice.invoice.export", filters, ctx)
    headers, *rows = load_workbook(io.BytesIO(base64.b64decode(out.content_base64))).active.iter_rows(values_only=True)
    return [dict(zip(headers, row, strict=True)) for row in rows]


def column(rows: list[dict], header: str) -> int:
    """What a column adds up to, in cents, as the spreadsheet's own sum: an empty cell adds nothing."""
    return int(sum(Decimal(str(row[header])) for row in rows if row[header] is not None) * 100)


def invoiced(**filters) -> int:
    return run("invoice.invoice.totals", filters).invoiced_amount


def income(period: str):
    return run("invoice.invoice.revenue", {"period": period})


def test_the_total_column_adds_up_to_the_figure_over_the_list(at):
    at(DEC_5)
    manual()
    replaced(ticket())
    replaced(ticket(line(150, "10"), line(1000, "21")))
    ticket()

    assert column(rows_of(), "Total") == invoiced() == 1210 + 2200 + (165 + 1210) + 2200


def test_the_income_report_s_file_adds_up_to_its_base_its_tax_and_its_total(at):
    at(DEC_5)
    manual()
    replaced(ticket(line(150, "10"), line(1000, "21")))

    rows = rows_of(**DECEMBER, as_income=True)

    shown = income("2026-12")
    assert [column(rows, header) for header in ("Taxable base", "Tax", "Total")] == [shown.base, shown.tax, shown.total]
    assert shown.total == 1210 + 165 + 1210


def test_the_full_invoice_keeps_one_row_that_names_its_ticket_and_adds_nothing(at):
    at(DEC_5)
    old = ticket(line(150, "10"), line(1000, "21"))
    new = replaced(old)

    rows = rows_of()

    kept = [row for row in rows if row["Number"] == new.number]
    assert kept == [
        {
            "Number": new.number,
            "Date": dt.datetime(2026, 12, 5),
            "Customer": "Talleres Pérez SL",
            "Tax ID": "B12345674",
            "Taxable base": None,
            "Rate %": None,
            "Tax": None,
            "Total": None,
            "Replaces": old.number,
        }
    ]
    assert [(row["Total"], row["Replaces"]) for row in rows if row["Number"] == old.number] == [(12.1, None), (1.65, None)]


def test_a_file_without_a_replaced_ticket_has_no_column_for_it(at):
    at(DEC_5)
    ticket()

    assert "Replaces" not in rows_of()[0]


def test_the_full_invoice_adds_up_when_the_list_leaves_its_ticket_out(at):
    at(DEC_5)
    old = ticket()
    new = replaced(old)

    [row] = rows_of(search=new.number)

    assert (row["Total"], row["Replaces"]) == (22, old.number)
    assert column([row], "Total") == invoiced(search=new.number)
    assert column(rows_of(invoice_type="F3"), "Total") == invoiced(invoice_type="F3") == 2200


def test_a_ticket_replaced_the_month_after_adds_up_in_each_file_as_on_its_screen(at):
    at(NOV_20)
    old = ticket()
    at(DEC_5)
    new = replaced(old)
    manual()

    listed = rows_of(**DECEMBER)
    reported = rows_of(**DECEMBER, as_income=True)

    assert column(listed, "Total") == invoiced(**DECEMBER) == 2200 + 1210
    # The sale is November's income: December's report never counts it again.
    assert column(reported, "Total") == income("2026-12").total == 1210
    assert [(row["Number"], row["Total"], row["Replaces"]) for row in reported if row["Replaces"]] == [
        (new.number, None, old.number)
    ]


def test_the_rectification_of_the_full_invoice_takes_the_sale_off_once(at):
    at(DEC_5)
    new = replaced(ticket())
    run("invoice.invoice.rectify", {"number": new.number, "reason": "Returned"})

    assert column(rows_of(), "Total") == invoiced() == 0
    assert column(rows_of(**DECEMBER, as_income=True), "Total") == income("2026-12").total == 0


def test_what_is_due_and_the_surcharge_are_not_added_twice(at, equivalence_surcharge):
    at(DEC_5)
    manual(lines=[line(10000)], withholding_rate=15)
    replaced(ticket({**line(1000, None), "tax_category_key": "product.generic"}))

    rows = rows_of()

    [full] = [row for row in rows if row["Replaces"]]
    assert [full[header] for header in ("Surcharge rate %", "Surcharge", "Withholding", "Amount due")] == [None] * 4
    assert column(rows, "Total") == invoiced()
    assert column(rows, "Amount due") == invoiced() - 1500


def test_the_column_is_in_the_person_s_language(at):
    at(DEC_5)
    old = ticket()
    new = replaced(old)

    rows = rows_of(ctx_for(language="es"))

    assert {row["Número"]: row["Sustituye a"] for row in rows} == {old.number: None, new.number: old.number}
