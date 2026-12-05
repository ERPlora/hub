"""The notebook for Jupyter (``apps.reports.jupyter``): the report's name and period, then each block with what was
asked as text and its calculation as a code cell, in the format of Jupyter's notebooks (nbformat 4), checked by
Jupyter's own validator. No data nor result goes inside."""

import json

import nbformat
from django.utils import translation

from apps.reports import exporting, jupyter

RESULT = {
    "status": "done",
    "outputs": [{"type": "figure", "label": "Takings", "value": 98765.43, "format": "currency"}],
    "error": None,
    "calculated_at": None,
}


def shown(language: str = "en", **report) -> exporting.Seen:
    blocks = [
        {"request": "Sales by weekday", "code": 'sales = data["sales"]\nshow.chart(sales.groupby("weekday")["total"].sum())', "result": RESULT},
        {"request": "Cash <b>by</b> session", "code": "show.text('ok')\n", "result": None},
    ]
    fields = {"title": "November", "period": "this_month", "period_from": None, "period_to": None, "blocks": blocks}
    return exporting.Seen({**fields, **report}, by="Ana", language=language, currency="EUR")


def read(seen: exporting.Seen) -> nbformat.NotebookNode:
    return nbformat.reads(jupyter.report_notebook(seen).decode(), as_version=nbformat.NO_CONVERT)


def test_the_notebook_is_a_valid_jupyter_notebook_of_version_4():
    notebook = read(shown())
    nbformat.validate(notebook)
    assert (notebook.nbformat, notebook.nbformat_minor) == (4, 5)
    assert notebook.metadata.kernelspec.name == "python3"


def test_each_block_is_what_was_asked_as_text_and_its_calculation_as_code_in_their_order():
    cells = read(shown()).cells
    assert [(cell.cell_type, cell.source) for cell in cells] == [
        ("markdown", "# November\n\nThis month"),
        ("markdown", "## 1. Sales by weekday"),
        ("code", 'sales = data["sales"]\nshow.chart(sales.groupby("weekday")["total"].sum())'),
        ("markdown", "## 2. Cash <b>by</b> session"),
        ("code", "show.text('ok')\n"),
    ]
    assert all(cell.outputs == [] and cell.execution_count is None for cell in cells if cell.cell_type == "code")
    assert len({cell.id for cell in cells}) == len(cells)


def test_no_result_goes_inside():
    assert "98765" not in jupyter.report_notebook(shown()).decode()


def test_the_notebook_is_written_in_the_language_of_whoever_exports():
    with translation.override("en"):
        notebook = read(shown("es", title=""))
    assert notebook.cells[0].source == "# Informe sin nombre\n\nEste mes"


def test_it_is_utf_8_json():
    content = jupyter.report_notebook(shown(title="Café"))
    assert json.loads(content.decode("utf-8"))["cells"][0]["source"] == ["# Café\n", "\n", "This month"]
