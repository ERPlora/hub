"""Exporting a report (REPORTS-F10, F11): the PDF, the Excel and a block's CSV carry the last result each block's reader
calculated, never someone else's, and never how it was calculated. Nothing is calculated again: the isolated function
is never called and nothing is written."""

import base64
import datetime as dt
import io

import openpyxl
import pypdfium2
import pytest
from live.errors import NotFound, PermissionDenied
from live.operations import registry

from apps.reports import runner
from apps.reports.models import Block, Report

from .conftest import HUB_DB, outbox, person_ctx, run, saved

pytestmark = HUB_DB

AT = dt.datetime(2026, 12, 2, 10, 15, tzinfo=dt.UTC)


def calculated(report: Report, by, position: int, value: float, **fields) -> Block:
    outputs = [
        {"type": "figure", "label": "Takings", "value": value, "format": "currency"},
        {"type": "table", "columns": ["Product", "Units"], "rows": [["Espresso", value]]},
    ]
    return Block.objects.create(
        report=report,
        position=position,
        request=f"Sales {position}",
        code=f"show.figure('Takings', {value}, format='currency')",
        sources=[{"key": "sales", "params": {}}],
        status="done",
        outputs=outputs,
        calculated_at=AT,
        calculated_by=by,
        **fields,
    )


@pytest.fixture
def report(ana, marta) -> Report:
    """November: its first block calculated by Ana, its second by Marta."""
    november = saved("November")
    calculated(november, ana.person, 1, 1111.0)
    calculated(november, marta.person, 2, 2222.0)
    return november


@pytest.fixture(autouse=True)
def no_function(monkeypatch):
    """Exporting never reaches the isolated function."""

    def refuse(*args, **kwargs):
        raise AssertionError("an export called the isolated function")

    monkeypatch.setattr(runner, "invoke", refuse)


def content(out) -> bytes:
    return base64.b64decode(out.content_base64)


def pdf_text(out) -> str:
    return " ".join(" ".join(page.get_textpage().get_text_bounded() for page in pypdfium2.PdfDocument(content(out))).split())


def test_the_pdf_carries_the_results_its_reader_calculated_and_not_another_person_s(report, ana):
    out = run("reports.report.pdf", {"id": str(report.pk)}, person_ctx(ana))
    said = pdf_text(out)
    assert (out.filename, out.content_type) == ("November.pdf", "application/pdf")
    assert "Calculated by ana" in said
    assert "€1,111.00" in said
    assert "2222" not in said and "2,222" not in said
    assert "2. Sales 2 This block has not been calculated." in said
    assert outbox() == []


def test_the_excel_carries_the_results_its_reader_calculated_and_not_another_person_s(report, marta):
    out = run("reports.report.excel", {"id": str(report.pk)}, person_ctx(marta))
    book = openpyxl.load_workbook(io.BytesIO(content(out)))
    assert out.filename == "November.xlsx"
    assert out.content_type == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    assert book.sheetnames == ["Summary", "2 Sales 2"]
    assert ["Takings", 2222] in [[cell for cell in row if cell is not None] for row in book["Summary"].iter_rows(values_only=True)]


def test_no_export_carries_how_a_block_was_calculated(report, ana):
    pdf = pdf_text(run("reports.report.pdf", {"id": str(report.pk)}, person_ctx(ana)))
    book = openpyxl.load_workbook(io.BytesIO(content(run("reports.report.excel", {"id": str(report.pk)}, person_ctx(ana)))))
    cells = " ".join(str(cell) for sheet in book for row in sheet.iter_rows(values_only=True) for cell in row if cell)
    csv = content(run("reports.block.csv", {"id": str(report.blocks.get(position=1).pk)}, person_ctx(ana))).decode()
    for exported in (pdf, cells, csv):
        assert "show." not in exported and "format=" not in exported
    assert "reports.report.notebook" not in registry


def test_a_block_s_csv_is_the_table_its_reader_calculated(report, ana):
    mine = report.blocks.get(position=1)
    out = run("reports.block.csv", {"id": str(mine.pk)}, person_ctx(ana))
    assert (out.filename, out.content_type) == ("Sales 1.csv", "text/csv")
    assert content(out).decode("utf-8-sig") == "Product,Units\nEspresso,1111.0\n"


def test_a_block_another_person_calculated_has_no_csv_for_this_one(report, ana):
    hers = report.blocks.get(position=2)
    with pytest.raises(NotFound, match="no table"):
        run("reports.block.csv", {"id": str(hers.pk)}, person_ctx(ana))


def test_an_unsaved_report_is_named_so_in_the_language_of_whoever_exports(ana):
    draft = Report.objects.create(created_by=ana.person)
    out = run("reports.report.pdf", {"id": str(draft.pk)}, person_ctx(ana, language="es"))
    assert out.filename == "Informe sin nombre.pdf"


def test_another_person_s_unsaved_notebook_cannot_be_exported(ana, marta):
    draft = Report.objects.create(created_by=marta.person)
    for name in ("reports.report.pdf", "reports.report.excel"):
        with pytest.raises(NotFound):
            run(name, {"id": str(draft.pk)}, person_ctx(ana))


def test_an_employee_exports_nothing(report, make_user):
    employee = person_ctx(make_user("pau", role="hub_employee"), role="hub_employee")
    block = report.blocks.first()
    for name, ref in (
        ("reports.report.pdf", report.pk),
        ("reports.report.excel", report.pk),
        ("reports.block.csv", block.pk),
    ):
        with pytest.raises(PermissionDenied):
            run(name, {"id": str(ref)}, employee)
