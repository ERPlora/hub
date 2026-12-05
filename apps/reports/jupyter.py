"""The notebook for Jupyter (``.ipynb``, nbformat 4.5, its JSON written as Jupyter writes it): the report's name and
period on top, then each block with what was asked as text and its calculation in Python as a code cell, in its order.
Neither the business's data nor any result goes inside."""

import json
from typing import Any

from django.utils import translation

from apps.reports import exporting

CONTENT_TYPE = "application/x-ipynb+json"
METADATA = {
    "kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"},
    "language_info": {"name": "python"},
}


def report_notebook(seen: exporting.Seen) -> bytes:
    report = seen.report
    with translation.override(seen.language):
        title = f"# {exporting.name(report)}\n\n{exporting.period_text(report, seen.language)}"
    cells = [_markdown("report", title)]
    for number, block in enumerate(report["blocks"], start=1):
        cells.append(_markdown(f"block-{number}-request", f"## {number}. {block['request']}"))
        cells.append(_code(f"block-{number}-code", block["code"]))
    notebook = {"cells": cells, "metadata": METADATA, "nbformat": 4, "nbformat_minor": 5}
    return json.dumps(notebook, ensure_ascii=False, indent=1).encode()


def _markdown(cell_id: str, text: str) -> dict[str, Any]:
    return {"cell_type": "markdown", "id": cell_id, "metadata": {}, "source": _lines(text)}


def _code(cell_id: str, code: str) -> dict[str, Any]:
    return {
        "cell_type": "code",
        "id": cell_id,
        "metadata": {},
        "execution_count": None,
        "outputs": [],
        "source": _lines(code),
    }


def _lines(text: str) -> list[str]:
    """A cell's source as Jupyter keeps it on disk: its lines, each with its own end."""
    return text.splitlines(keepends=True)
