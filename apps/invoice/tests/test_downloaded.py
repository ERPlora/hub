"""A ticket and the full invoice that replaces it, in every file the Invoices list downloads as its table shows it: the
CSV and the PDF, and the Excel of whoever only sees their own (INVOICE-F24). Each keeps both rows and adds the sale once,
so its «Total» adds up to the list's «Invoiced» figure (INVOICE-F16). The records are sealed in VeriFactu's testing
environment and never sent: nothing here leaves the machine."""

import base64
import csv
import datetime as dt
import io
import json
from decimal import Decimal

import pypdfium2
import pytest
from django.utils import translation
from live.context import OperationContext
from openpyxl import load_workbook

from apps.invoice.tests.conftest import A, HUB_DB, ctx_for, run
from apps.invoice.tests.manual import RECIPIENT, line, manual
from base.models import Membership
from base.permissions import access_for

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]

COLUMNS = [
    {"key": "number", "label": "Number"},
    {"key": "total_amount", "label": "Total"},
    {"key": "invoice_type", "label": "Type"},
]

DEC_24 = ("Europe/Madrid", dt.datetime(2026, 12, 24, 11, 0, tzinfo=dt.UTC))
TYPES = {"F1": "Factura completa", "F2": "Tique", "F3": "Sustituye a un tique", "R1": "Factura rectificativa"}
#: The names the Invoices screen gives each type in Spanish.
SCREEN_TYPES = {"F1": "Factura", "F2": "Tique", "F3": "Factura", "R1": "Rectificativa"}


def replaced_ticket(ctx=None):
    """A ticket of 22.00 € and the full invoice its customer asked for."""
    ticket = run("invoice.invoice.create", {"series_code": "TICKET", "lines": [line(2000, "10")]}, ctx)
    return ticket, run("invoice.invoice.substitute", {"number": ticket.number, **RECIPIENT}, ctx).invoice


def download(file_format: str, ctx=None, columns=COLUMNS, **filters) -> bytes:
    """The file «Download» saves of the list with ``filters``, as the browser asks for it."""
    ctx = ctx or ctx_for("hub_owner")
    asked = {"operation": "invoice.invoice.list", "format": file_format, "title": "Invoices"}
    asked |= {"columns": json.dumps(columns), "params": json.dumps(filters)}
    with translation.override(ctx.language):
        return base64.b64decode(run("base.list.export", asked, ctx).content_base64)


def by_number(table) -> dict[str, dict]:
    headers, *rows = table
    return {row[0]: dict(zip(headers, row, strict=True)) for row in rows}


def spanish_pdf(types: dict[str, str]) -> str:
    """The text of the list's PDF downloaded in Spanish with the table's columns, its types named as ``types``."""
    columns = [
        {"key": "number", "label": "Número"},
        {"key": "customer_name", "label": "Cliente"},
        {"key": "total_amount", "label": "Total"},
        {"key": "status", "label": "Estado", "options": {"issued": "Emitida", "cancelled": "Cancelada"}},
        {"key": "issue_date", "label": "Fecha"},
        {"key": "invoice_type", "label": "Tipo", "options": types},
    ]
    document = pypdfium2.PdfDocument(download("pdf", ctx_for("hub_owner", language="es"), columns))
    return "".join(page.get_textpage().get_text_range() for page in document)


def csv_of(ctx=None, **filters) -> dict[str, dict]:
    return by_number(csv.reader(io.StringIO(download("csv", ctx, **filters).decode("utf-8-sig"))))


def excel_of(ctx, **filters) -> dict[str, dict]:
    return by_number(load_workbook(io.BytesIO(download("xlsx", ctx, **filters))).active.iter_rows(values_only=True))


def total(rows: dict[str, dict]) -> int:
    """What «Total» adds up to, in cents: an empty cell adds nothing."""
    return int(sum(Decimal(str(row["Total"])) for row in rows.values() if row["Total"]) * 100)


def invoiced(ctx=None, **filters) -> int:
    return run("invoice.invoice.totals", filters, ctx).invoiced_amount


@pytest.fixture
def employee(make_user) -> OperationContext:
    user = make_user("ana", role=Membership.Role.EMPLOYEE)
    return OperationContext(scope=A, actor=user, permissions=access_for(user, A))


def test_the_csv_adds_up_to_the_figure_over_the_list():
    ticket, full = replaced_ticket()
    manual()

    rows = csv_of()

    assert total(rows) == invoiced() == 2200 + 1210
    assert (rows[ticket.number]["Total"], rows[ticket.number]["Replaces"]) == ("22.00", "")
    assert (rows[full.number]["Total"], rows[full.number]["Replaces"]) == ("", ticket.number)


def test_the_excel_of_whoever_only_sees_theirs_adds_up_to_their_figure(employee):
    ticket, full = replaced_ticket(employee)
    manual()

    rows = excel_of(employee)

    assert set(rows) == {ticket.number, full.number}
    assert total(rows) == invoiced(employee) == 2200
    assert (rows[full.number]["Total"], rows[full.number]["Replaces"]) == (None, ticket.number)


def test_the_pdf_writes_the_amount_once_and_names_the_ticket():
    ticket, full = replaced_ticket()

    document = pypdfium2.PdfDocument(download("pdf"))
    text = "".join(page.get_textpage().get_text_range() for page in document)

    assert text.count("22.00") == 1
    assert "Replaces" in text
    assert (text.count(full.number), text.count(ticket.number)) == (1, 2)


def test_the_pdf_reads_each_number_state_and_day_in_one_piece(at):
    at(DEC_24)
    ticket, full = replaced_ticket()
    returned = manual(customer_name="Talleres Mecánicos Hermanos Pérez y Asociados SL")
    correction = run("invoice.invoice.rectify", {"number": returned.number, "reason": "Returned"}).invoice

    text = spanish_pdf(TYPES)

    for whole in (ticket.number, full.number, returned.number, correction.number, "Cancelada", "24 dic 2026"):
        assert whole in text
    assert text.count(ticket.number) == 2


def test_the_pdf_reads_the_replaced_ticket_in_one_piece_beside_a_large_amount(at):
    at(DEC_24)
    ticket, _full = replaced_ticket()
    manual(customer_name="Consultoría Martínez y Asociados SL", lines=[line(12345678)])
    returned = manual(customer_name="Consultoría Martínez y Asociados SL")
    run("invoice.invoice.rectify", {"number": returned.number, "reason": "Returned"})

    text = spanish_pdf(SCREEN_TYPES)

    assert "149.382,70" in text
    assert text.count(ticket.number) == 2


def test_the_full_invoice_carries_its_amount_when_the_list_leaves_its_ticket_out(employee):
    ticket, full = replaced_ticket(employee)

    for rows in (csv_of(invoice_type="F3"), excel_of(employee, invoice_type="F3")):
        assert total(rows) == invoiced(invoice_type="F3") == 2200
        assert rows[full.number]["Replaces"] == ticket.number


def test_a_ticket_on_another_page_of_the_list_is_still_in_the_file(monkeypatch):
    monkeypatch.setattr("base.list_reading.PAGE", 1)
    replaced_ticket()

    assert total(csv_of()) == invoiced() == 2200


def test_no_amount_of_a_repeated_document_reaches_the_file():
    _ticket, full = replaced_ticket()
    amounts = [{"key": key, "label": key} for key in ("number", "base_amount", "tax_amount", "total_amount")]

    row = csv_of(columns=amounts)[full.number]

    assert (row["base_amount"], row["tax_amount"], row["total_amount"]) == ("", "", "")


def test_a_file_without_a_replaced_ticket_has_the_table_s_columns_alone():
    manual()

    assert [list(row) for row in csv_of().values()] == [["Number", "Total", "Type"]]


def test_the_column_is_in_the_person_s_language():
    ticket, full = replaced_ticket()

    assert csv_of(ctx_for("hub_owner", language="es"))[full.number]["Sustituye a"] == ticket.number
