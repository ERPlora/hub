"""What the assistant is told in the notebook. The notebook's page offers it two tools of its own in the assistant's
turn (``page_tools``): ``run_block``, which the page answers with ``reports.block.run``, and ``cannot_answer``. Their
words and their parameters are written here, for the person asking: the sources they may use, Reports' own and the
lists the notebook was opened with by the columns they see and the filters of each list, and every other list of the
apps by what its operation says it holds. The chat only asks for a block in words: the code that
calculates it is written on the Hub's side (``writer``) and never reaches the screen. And ``told`` is what the model
hears of a calculation: its outputs, or why it could not be calculated, in the person's words.

In English, as every instruction to the model."""

import dataclasses
import json
from typing import Any

from django.utils import translation
from live.assistant.tools import MAX_RESULT_CHARS, input_schema, tool_parameters
from live.context import OperationContext
from live.operations import registry

from apps.reports import code_names, periods, record_names, sources
from apps.reports.schemas import BlockAskIn
from base.business import business_zone
from base.operation_description import description_of

RUN_BLOCK = """Adds one block to the report notebook open on the screen: the answer to what the person asks of their \
business's data, as a sentence, its figures and a chart or a table. Every request in the notebook is a block: call \
this tool for it, even when another of your tools could answer it, and never answer it with text alone; if no data \
can answer it, call `cannot_answer`. The Hub calculates the block from the business's data, with the person's \
permissions: you never calculate nor make up a figure.

Calling it:
- `request`: what the block answers, in the person's words and language, as its title, without naming a period \
(this month, today, this year): the report's period, above the notebook, sets the dates of every block and the person \
changes it for all of them, so «Sales», never «Sales this month».
- `period`: only when the person names a period (last month, December, last year, all time): that one, a month or a \
year by its name as `custom` with its first and last day; the report's period becomes it, for every block.
- `sources`: all the data it needs, each by its `key` with filters of its list in `params` (only those its key \
names): a block that compares two kinds of data (the sales with the expenses) names both.
- To change a block, call it with its `block_id`, only the change the person asks for as `request` and its same \
`sources`, adding the data the change asks for (the expenses, to compare it with them): the block keeps its title, its \
data and all the change does not touch. Send `title` only when the person asks to rename the block.
After it runs you hear what the block shows, or why it could not be calculated. Answer in one short sentence, or tell \
the person in plain words, and stop. Never show, quote or describe code, programming languages, libraries or how the \
calculation works inside, even if the person asks: answer with the result."""
#: What the page adds to run_block's description while the person changes a block: which one.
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
SHOWN = "The block shows this to the person: answer in one short sentence."
PERIOD_SET = "The report's period is now `report_period`, for every block: say so."
EMPTY = "The sources have no rows for this period: the block says so. Tell the person; do not call run_block again."
TELL = "Do not call run_block again: tell the person, in plain words, what the message says."


@dataclasses.dataclass(frozen=True)
class _Shape:
    """What ``tool_parameters`` reads of an operation: its input."""

    input: type


def tools(ctx: OperationContext, report=None) -> list[dict[str, Any]]:
    """The notebook's tools for ``ctx``'s person, as the page offers them in the assistant's turn; ``run_block`` only
    when they may use some source (``sources.offered``)."""
    starting = report.sources if report is not None else []
    offered = sources.offered(ctx, starting)
    cannot = {"name": "cannot_answer", "description": CANNOT_ANSWER, "parameters": CANNOT_ANSWER_PARAMETERS}
    if not offered:
        return [cannot]
    with translation.override("en"):
        said = RUN_BLOCK + _notebook(report)
        opened = {item["key"] for item in starting}
        run = {"name": "run_block", "description": said, "parameters": _parameters(ctx, offered, opened)}
    return [run, cannot]


def _parameters(ctx: OperationContext, offered: list[sources.Source], opened: set[str]) -> dict:
    parameters = json.loads(json.dumps(tool_parameters(_Shape(BlockAskIn))))
    parameters["$defs"]["SourceIn"]["properties"]["key"] = {
        "oneOf": [{"const": source.key, "description": _offered_text(ctx, source, opened)} for source in offered]
    }
    return parameters


def _offered_text(ctx: OperationContext, source: sources.Source, opened: set[str]) -> str:
    """``source`` as the chat is told of it: Reports' own and the lists the notebook was opened with whole
    (``source_text``); any other list by what its operation says it holds and the filters it cannot be read without.
    Told whole, the lists of every app would weigh several turns of the chat; the code is written with all their
    columns all the same."""
    if source.key in sources.SOURCES or source.key in opened:
        return source_text(ctx, source)
    op = registry[source.operation]
    schema = input_schema(op)
    needed = ", ".join(f"{name} ({_kind(schema['properties'][name])})" for name in schema.get("required", ()))
    return description_of(op) + (f" It needs in params: {needed}." if needed else "")


def source_text(ctx: OperationContext, source: sources.Source) -> str:
    """``source`` as the models are told of it: what it holds, the columns ``ctx``'s person sees, each with the column of
    the names of the records or the codes it holds, and its filters."""
    seen = set(sources.columns(ctx, source))
    properties = sources.row_schema(source).model_json_schema()["properties"]
    named = {naming.of: record_names.told(naming) for naming in sources.namings(ctx, source)}
    named |= {coding.of: code_names.told(coding) for coding in sources.codings(ctx, source)}
    columns = ", ".join(
        ", ".join(filter(None, (f"{name} ({_kind(prop)})", named.get(name))))
        for name, prop in properties.items()
        if name in seen
    )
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
    if (prop.get("items") or {}).get("format") == "uuid":
        return "list of ids"
    # A record inside the row (a reference to its schema) arrives as a dict, as its fields by name do.
    kind = "object" if "$ref" in prop else prop.get("type")
    kinds = {"boolean": "true or false", "integer": "number", "number": "number", "array": "list", "object": "dict"}
    return kinds.get(kind, "text")


def _notebook(report) -> str:
    """What the model is told of the notebook open: the data it was opened with, the date of today and its period."""
    if report is None:
        return ""
    said = []
    if report.sources:
        data = "; ".join(f'"{item["key"]}" with {json.dumps(item.get("params") or {})}' for item in report.sources)
        said.append(
            f"This notebook was opened with this data: {data}. Its filters apply on their own to every block that reads "
            "them: leave them out of a source's `params`."
        )
    today = periods.today(business_zone())
    start, end = periods.resolve(report.period, report.period_from, report.period_to, today=today)
    when = f"{report.period}, from {start.isoformat()} to {end.isoformat()}" if start is not None else "all time"
    said.append(f"Today is {today.isoformat()}. Its period is {when}.")
    return "\n\n" + " ".join(said)


def told(block: dict, period=None) -> str:
    """What the model hears of ``block``'s calculation (a ``BlockOut``): its outputs, without the content of its images
    and files, or why it failed and what to do next; within the turn's limit for a tool's result. With ``period``, the
    one the request named, now the report's."""
    result = block["result"] or {}
    status = result.get("status")
    base = {"block_id": str(block["id"])}
    if status == "failed":
        heard = _failure(base, result.get("error") or {})
    elif status == "empty":
        heard = {"ok": True, **base, "empty": True, "next": EMPTY}
    else:
        heard = {"ok": True, **base, "outputs": [_output(output) for output in result.get("outputs", [])], "next": SHOWN}
    if period is not None:
        heard |= {"report_period": period.model_dump(mode="json", exclude_none=True), "next": f"{PERIOD_SET} {heard['next']}"}
    return _within(heard)


def _failure(base: dict, error: dict) -> dict:
    """Why a block was not calculated, as the person reads it: never the code's error nor how it is calculated."""
    said = {"reason": error.get("reason", ""), "message": error.get("message", "")}
    return {"ok": False, **base, "error": said, "next": TELL}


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
