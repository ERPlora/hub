"""The report as a PDF: a page (``reports/report.html``) with its name, its period and who calculated it, and each block
with what was asked and its outputs, printed by WeasyPrint (``live.pdf``) with its stylesheet (``reports/report.css``).
A chart goes as the table of its data: the server draws no charts. A file a block prepared is downloaded from its block
and does not go inside."""

from typing import Any

from django.template.loader import render_to_string
from django.utils import translation
from live import pdf

from apps.reports import exporting

CONTENT_TYPE = "application/pdf"
STYLESHEET = "reports/report.css"


def report_pdf(seen: exporting.Seen) -> bytes:
    return pdf.render_pdf(report_page(seen), stylesheets=[render_to_string(STYLESHEET)])


def report_page(seen: exporting.Seen) -> str:
    """The whole HTML page the PDF is printed from, in the language of whoever exports."""
    report = seen.report
    with translation.override(seen.language):
        return render_to_string(
            "reports/report.html",
            {
                "language": seen.language,
                "name": exporting.name(report),
                "period": exporting.period_text(report, seen.language),
                "calculated": exporting.calculated_text(seen),
                "blocks": [_block(number, block, seen) for number, block in enumerate(report["blocks"], start=1)],
            },
        )


def _block(number: int, block: dict[str, Any], seen: exporting.Seen) -> dict[str, Any]:
    return {
        "number": number,
        "request": block["request"],
        "reason": exporting.reason(block["result"]),
        "parts": _parts(exporting.outputs(block), seen),
    }


def _parts(outputs: list[dict[str, Any]], seen: exporting.Seen) -> list[dict[str, Any]]:
    """What the page shows of each output, in its order; the figures in a row next to each other."""
    parts: list[dict[str, Any]] = []
    for output in outputs:
        part = _part(output, seen)
        if part is None:
            continue
        if part["kind"] == "figures" and parts and parts[-1]["kind"] == "figures":
            parts[-1]["figures"].extend(part["figures"])
        else:
            parts.append(part)
    return parts


def _part(output: dict[str, Any], seen: exporting.Seen) -> dict[str, Any] | None:
    kind = output["type"]
    if kind == "text":
        return {"kind": "text", "text": output["text"]}
    if kind == "figure":
        return {"kind": "figures", "figures": [{"label": output["label"], "value": exporting.figure_text(output, seen)}]}
    if kind in {"table", "chart"}:
        columns, rows = exporting.as_table(output)
        formats = exporting.column_formats(output)
        cells = [[_cell(value, formats.get(at), seen) for at, value in enumerate(row)] for row in rows]
        headers = [{"text": column, "number": _figures(cells, at)} for at, column in enumerate(columns)]
        return {"kind": "table", "caption": output.get("title", ""), "columns": headers, "rows": cells}
    if kind == "image":
        return {"kind": "image", "src": f"data:{output['media_type']};base64,{output['data']}"}
    return None


def _cell(value: Any, number_format: str | None, seen: exporting.Seen) -> dict[str, Any]:
    """A cell; in a column of amounts or percentages, written as a figure of its format is."""
    number = exporting.is_number(value)
    if number and number_format:
        return {"text": exporting.figure_text({"value": value, "format": number_format}, seen), "number": True}
    return {"text": exporting.cell_text(value, seen.language), "number": number}


def _figures(rows: list[list[dict[str, Any]]], at: int) -> bool:
    """Whether the column ``at`` holds figures: its header goes to the right, over them."""
    cells = [row[at] for row in rows if at < len(row) and row[at]["text"]]
    return bool(cells) and all(cell["number"] for cell in cells)
