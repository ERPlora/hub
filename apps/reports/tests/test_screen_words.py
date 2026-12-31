"""What a report's blocks answer reaches the assistant's model by the words the screens say, never by the code: a chart's
type as the block's chart switch says it, and what a figure, a chart or a column of a table holds by a plain name, since
no screen writes it (the block shows the figure as money, a percentage or a plain number)."""

import pytest

from base.tests.screen_read import read_as

OUTPUTS = [
    {"type": "figure", "label": "Sales", "value": 12.5, "format": "currency"},
    {"type": "chart", "kind": "bar", "title": "By day", "labels": [], "values": [], "format": "percent"},
    {"type": "table", "columns": ["Total", "Share", "Units"], "rows": [], "formats": {"Total": "currency", "Share": "percent", "Units": "number"}},
]

SAID = [
    {"type": "figure", "label": "Sales", "value": 12.5, "format": "Importe"},
    {"type": "chart", "kind": "Gráfico de barras", "title": "By day", "labels": [], "values": [], "format": "Porcentaje"},
    {"type": "table", "columns": ["Total", "Share", "Units"], "rows": [], "formats": {"Total": "Importe", "Share": "Porcentaje", "Units": "Número"}},
]

REPORTS = ["reports.report.create", "reports.report.detail", "reports.report.duplicate", "reports.report.rename", "reports.report.save", "reports.report.set_period"]
BLOCKS = ["reports.block.duplicate", "reports.block.move", "reports.block.pin", "reports.block.unpin"]


@pytest.mark.parametrize("operation", REPORTS)
def test_the_outputs_of_a_report_s_blocks_reach_the_model_as_the_block_says_them(operation):
    told = read_as(operation, {"blocks": [{"result": {"outputs": OUTPUTS}}]}, "es")
    assert told == {"blocks": [{"result": {"outputs": SAID}}]}


@pytest.mark.parametrize("operation", BLOCKS)
def test_the_outputs_of_a_block_reach_the_model_as_the_block_says_them(operation):
    assert read_as(operation, {"result": {"outputs": OUTPUTS}}, "es") == {"result": {"outputs": SAID}}


def test_each_chart_type_reaches_the_model_as_the_chart_switch_says_it():
    kinds = [{"type": "chart", "kind": kind, "title": "", "labels": [], "values": [], "format": "number"} for kind in ("line", "list")]
    told = read_as("reports.report.detail", {"blocks": [{"result": {"outputs": kinds}}]}, "es")
    assert [output["kind"] for output in told["blocks"][0]["result"]["outputs"]] == ["Gráfico de líneas", "Lista de barras"]
