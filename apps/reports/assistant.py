"""What the assistant is told in the notebook. The notebook's page offers it tools of its own in the assistant's turn
(``page_tools``): ``run_block``, which the page answers with ``reports.block.run``, ``read_block``, which the page
answers with the block it shows, and ``cannot_answer``. Their words and their parameters are written here, for the
person asking: the sources they may use, with the columns they see and the filters of each list. And ``told`` is what the model hears of a calculation: its outputs, or its error to
correct within the same turn.

In English, as every instruction to the model."""

import dataclasses
import json
from typing import Any

from django.utils import translation
from live.assistant.tools import MAX_RESULT_CHARS, tool_parameters
from live.context import OperationContext
from live.operations import registry

from apps.reports import periods, sources
from apps.reports.schemas import BlockAskIn
from base import operations as platform
from base.business import business_zone

RUN_BLOCK = """Calculates one block of the report notebook open on the screen: the answer to what the person asks of \
their business's data, as a sentence, its figures and a chart or a table. Every request in the notebook is a block: \
call this tool for it, even when another of your tools could answer it, and never answer it with text alone; if no \
data can answer it, call `cannot_answer`. You never calculate nor make up a figure: you write Python (pandas) and the \
Hub runs it in an isolated environment, without internet, on the data it reads with the person's permissions. You get \
back what the code showed, or its error.

How to write the code:
- `data["<source>"]` is a pandas DataFrame of each source in `sources`, already filtered by its `params` and by the \
report's period. Amounts are in {currency} with their decimals, never in cents. Dates and times are on the business's \
clock and come as datetimes.
- `params` holds the report's period: `period`, `date_from` and `date_to` (ISO dates; None for the whole time) and \
`today`; and the business's `language` and `currency`. Use them to name the period: the data is already filtered by it.
- Show the answer with `show`, in this order: first `show.text(sentence)`, the answer in one or two sentences; then \
its key figures, `show.figure(label, value, format="currency" | "number" | "percent")`, a percent as 21 for 21 %, \
never 0.21; then one chart or one table:
  - `show.chart(series, kind="line" | "bar" | "list", title="")`: a Series (or a mapping of label to value) whose \
index is the labels; "line" over time, "bar" to compare a few, "list" for a ranking.
  - `show.table(dataframe)`: rows the person reads, its columns named in words (never business_day or \
customer_name), its values in words (never a code such as completed), without ids or row numbers.
  - `show.image(figure)`: a matplotlib figure, only for a chart those kinds cannot draw (a heat map).
  - `show.file(name, content, media_type)`: a file to download, only when asked for one.
- Write every text, label and column in `params["language"]`, and an amount or a number inside a text as that \
language writes it, with the currency's decimals: in Spanish 1.234,50 € and 21,5 %, in English €1,234.50.
- The code has no network: reaching the internet or resolving a name hangs about 20 s and fails, so compute only with \
`data` and `params`. No file but the sources exists.

Calling it:
- `request`: what the block answers, in the person's words and language, as its title.
- `sources`: the data it needs, each by its `key` with filters of its list in `params` (only those its key names).
- To change a block, first read it with `read_block`, then call this tool with its `block_id`, the request with the \
change and its code rewritten: keep all the change does not touch (its grouping, its figures, its chart).
- If the code fails you hear its error and traceback: correct the code and call it once more with the same `block_id` \
and `request`. If it fails again, or the data cannot be read, tell the person in their words and stop.
After it runs, answer in one short sentence: the block itself shows the result."""

READ_BLOCK = (
    "Reads a block of the report notebook open on the screen: what it answers (`request`), the data it reads "
    "(`sources`) and its `code`. Read a block before changing it: run_block then takes its code rewritten."
)
READ_BLOCK_PARAMETERS = {
    "type": "object",
    "properties": {"block_id": {"type": "string", "description": "The block to read."}},
    "required": ["block_id"],
}
#: What the page adds to run_block's description while the person changes a block: which one, and to read it first.
ROOM_FOR_THE_PAGE = 300

CANNOT_ANSWER = (
    "Says, in the report notebook open on the screen, that the business's data cannot answer what the person asked "
    "(the weather, another business, something no source holds): the screen says so and offers the suggested "
    "questions. Call it instead of run_block when no source can answer, never for a question a source can answer."
)
CANNOT_ANSWER_PARAMETERS = {
    "type": "object",
    "properties": {"request": {"type": "string", "description": "What the person asked, in their words."}},
    "required": ["request"],
}

#: What the model hears of a calculation, at most: the turn's own limit for a tool's result.
MAX_TOLD = MAX_RESULT_CHARS
TOLD_ROWS = 20
TOLD_POINTS = 60
TOLD_TEXT = 2000
TOLD_TRACEBACK = 3000
#: The failures a corrected code may fix; the rest (data, permissions, the function) are told to the person.
CODE_FAILURES = frozenset({"code_error", "timeout", "output_too_large", "bad_request"})
SHOWN = "The block shows this to the person: answer in one short sentence."
EMPTY = "The sources have no rows for this period: the block says so. Tell the person; do not call run_block again."
FIX = "Correct the code and call run_block once more with block_id {block} and the same request."
TELL = "Do not call run_block again: tell the person, in their words, what the message says."


@dataclasses.dataclass(frozen=True)
class _Shape:
    """What ``tool_parameters`` reads of an operation: its input."""

    input: type


def tools(ctx: OperationContext, report=None) -> list[dict[str, Any]]:
    """The notebook's tools for ``ctx``'s person, as the page offers them in the assistant's turn; ``run_block`` only
    when they may use some source."""
    offered = sources.available(ctx)
    cannot = {"name": "cannot_answer", "description": CANNOT_ANSWER, "parameters": CANNOT_ANSWER_PARAMETERS}
    if not offered:
        return [cannot]
    with translation.override("en"):
        description = RUN_BLOCK.format(currency=platform.business_currency(ctx.scope)) + _notebook(report)
        run = {"name": "run_block", "description": description, "parameters": _parameters(ctx, offered)}
    read = {"name": "read_block", "description": READ_BLOCK, "parameters": READ_BLOCK_PARAMETERS}
    return [run, read, cannot]


def _parameters(ctx: OperationContext, offered: list[sources.Source]) -> dict:
    parameters = json.loads(json.dumps(tool_parameters(_Shape(BlockAskIn))))
    parameters["$defs"]["SourceIn"]["properties"]["key"] = {
        "oneOf": [{"const": source.key, "description": _source_text(ctx, source)} for source in offered]
    }
    return parameters


def _source_text(ctx: OperationContext, source: sources.Source) -> str:
    seen = set(sources.columns(ctx, source))
    properties = sources.row_schema(source).model_json_schema()["properties"]
    columns = ", ".join(f"{name} ({_kind(prop)})" for name, prop in properties.items() if name in seen)
    accepted = registry[source.operation].input.model_json_schema()["properties"]
    filters = ", ".join(f"{name} ({_kind(prop)})" for name, prop in accepted.items() if name not in sources.PAGING)
    dated = "; the report's period sets its dates" if source.date_filters else "; it has no dates of the period"
    about = f" {source.about}" if source.about else ""
    return f"{str(source.label).capitalize()}{dated}.{about} Columns: {columns}. Filters in params: {filters}."


def _kind(prop: dict) -> str:
    """What a column or a filter holds, in a word or two."""
    if prop.get("money") is True:
        return "amount"
    choices = [choice for choice in prop.get("anyOf", []) if choice.get("type") != "null"]
    prop = choices[0] if choices else prop
    if "enum" in prop:
        return "|".join(str(value) for value in prop["enum"])
    named = {"date-time": "date and time", "date": "date", "uuid": "id"}
    if prop.get("format") in named:
        return named[prop["format"]]
    return {"boolean": "true or false", "integer": "number", "number": "number", "array": "list"}.get(
        prop.get("type"), "text"
    )


def _notebook(report) -> str:
    """What the model is told of the notebook open: the data it was opened with and its period."""
    if report is None:
        return ""
    said = []
    if report.sources:
        data = "; ".join(f'"{item["key"]}" with {json.dumps(item.get("params") or {})}' for item in report.sources)
        said.append(
            f"This notebook was opened with this data: {data}. Its filters apply on their own to every block that reads "
            "them: leave them out of a source's `params`."
        )
    start, end = periods.resolve(
        report.period, report.period_from, report.period_to, today=periods.today(business_zone())
    )
    if start is not None:
        said.append(f"Its period is {report.period}, from {start.isoformat()} to {end.isoformat()}.")
    return "\n\n" + " ".join(said) if said else ""


def told(block: dict) -> str:
    """What the model hears of ``block``'s calculation (a ``BlockOut``): its outputs, without the content of its images
    and files, or its error and what to do next; within the turn's limit for a tool's result."""
    result = block["result"] or {}
    status = result.get("status")
    base = {"block_id": str(block["id"])}
    if status == "failed":
        return _within(_failure(base, result.get("error") or {}))
    if status == "empty":
        return _within({"ok": True, **base, "empty": True, "next": EMPTY})
    outputs = [_output(output) for output in result.get("outputs", [])]
    stdout = (result.get("stdout") or "")[:TOLD_TEXT]
    return _within({"ok": True, **base, "outputs": outputs, "stdout": stdout, "next": SHOWN})


def _failure(base: dict, error: dict) -> dict:
    code = error.get("code", "")
    if code in CODE_FAILURES:
        traceback = (error.get("traceback") or "")[-TOLD_TRACEBACK:]
        error = {"kind": code, "message": error.get("message", ""), "traceback": traceback}
        return {"ok": False, **base, "error": error, "next": FIX.format(block=base["block_id"])}
    return {"ok": False, **base, "error": {"code": code, "message": error.get("message", "")}, "next": TELL}


def _output(output: dict) -> dict:
    kind = output.get("type")
    if kind == "text":
        return {"type": kind, "text": output["text"][:TOLD_TEXT]}
    if kind == "table":
        rows = output["rows"]
        return {"type": kind, "columns": output["columns"], "rows": rows[:TOLD_ROWS], "row_count": len(rows)}
    if kind == "chart":
        cut = {"labels": output["labels"][:TOLD_POINTS], "values": output["values"][:TOLD_POINTS]}
        return {"type": kind, "kind": output["kind"], "title": output.get("title", ""), **cut, "point_count": len(output["values"])}
    if kind in {"image", "file"}:
        return {key: output[key] for key in ("type", "name", "media_type") if key in output}
    return output


def _within(heard: dict) -> str:
    """``heard`` as JSON, its outputs cut from the end until it fits the turn's limit."""
    text = json.dumps(heard, ensure_ascii=False, default=str)
    outputs = heard.get("outputs")
    while len(text) > MAX_TOLD and outputs:
        outputs = outputs[:-1]
        text = json.dumps({**heard, "outputs": outputs, "cut": True}, ensure_ascii=False, default=str)
    return text[:MAX_TOLD]
