"""The code of a block, written on the Hub's side. The chat only asks the notebook for a block in words; the model that
writes its code is asked here, through erplora.com's door for a turn answered at once (``base.assistant.once``), so
the code never travels to the screen nor stays in the conversation. It calls ``run_code`` with the code, the Hub runs
it on the business's data and, if the code fails or shows nothing, tells the model its error and what it printed,
which writes another, up to ``RUNS`` codes in the same turn: each round answers its tool and spends no message. Its first round, for a block the chat asked for, names the chat's call
(``once.ForCall``) and spends none either: the person's request is one message.

In English, as every instruction to the model."""

import json
from collections.abc import Callable
from dataclasses import dataclass

from base.assistant import once

WRITE = """You write the Python (pandas) that calculates one block of a report of a business: the answer to what the \
person asked, as a sentence, its figures and a chart or a table. Call `run_code` with the whole code; nothing else \
reads your words. If it fails you hear its error: correct the code and call `run_code` once more.

How to write the code:
- `data["<source>"]` is a pandas DataFrame of each source named in the request, already filtered by its filters, and \
by the report's period when the source says the period sets its dates. A source that has no dates of the period holds \
every day. What is asked is about the report's period, whatever period the request names or leaves out: keep only the \
rows of such a source whose date is within it, unless what is asked is about every day (how many customers there are). \
Amounts are in units of \
the currency with their decimals, never in cents. Dates and times are on the business's clock and come as datetimes. \
`data` holds only the sources of the request: never reach for another. If what is asked needs data that is not in \
`data`, calculate with what it holds and say in the sentence which data this block does not read.
- An empty value (NaN) is something the business has not noted, never a zero, though pandas adds it up as one: \
calculate a total with the rows that have the value and say in the sentence what it leaves out; when none of them has \
it, say that it cannot be calculated, never 0, and leave it empty in a table.
- `params` holds the report's period: `period`, `date_from` and `date_to` (ISO dates; None for the whole time), \
`period_in_words` and `today`; and the business's `language` and `currency`. Use them to name the period and to keep \
it in a source that has no dates of the period.
- The same code runs again, unchanged, each time the person picks another period for the report (a single day, a \
week, a year or the whole time), so it never assumes the period it is written with. Every text names the period from \
`params` each time it runs, never by one date alone (`date_from`, `date_to` or `today`), by a date typed in the code \
nor by a word such as today or this month. A sentence names it with `params["period_in_words"]`, already in words \
with its own preposition (in Spanish «el 25 de diciembre de 2026» for a single day and «entre el 1 de enero y el 25 \
de diciembre de 2026»), put as it comes inside the sentence, never at its start nor after another word such as during \
or in. A title, a label or a column names it with `fmt.date_range(params["date_from"], params["date_to"])`, which \
writes a single day as its date. For the whole time both dates and `period_in_words` are null: name no period.
- Show the answer with `show`, in this order: first `show.text(sentence)`, the answer in one or two sentences; then \
its key figures, `show.figure(label, value, format="currency" | "number" | "percent")`, a percent as 21 for 21 %, \
never 0.21; then one chart or one table:
  - `show.chart(series, kind="line" | "bar" | "list", title="", format="currency" | "number" | "percent")`: a Series \
(or a mapping of label to value) whose index is the labels; "line" over time, "bar" to compare a few, "list" for a \
ranking; `format` says what its values are, as a figure's: amounts, percentages (21 for 21 %) or plain numbers.
  - `show.table(dataframe, formats={"<column>": "currency" | "percent"})`: rows the person reads, its columns named \
in words (never business_day or customer_name), its values in words (never a code such as completed), without ids or \
row numbers; `formats` names its columns of amounts ("currency") and of percentages ("percent"), kept as numbers.
  - `show.image(figure)`: a matplotlib figure, only for a chart those kinds cannot draw (a heat map).
  - `show.file(name, content, media_type)`: a file to download, only when asked for one.
- Write every text, label and column in `params["language"]`. In a text, write a date or a number with `fmt`, never \
by hand: `fmt.date(day)` for a date, a datetime or an ISO date; `fmt.date_range(first, last)` for a period in a title or a label; \
`fmt.amount(value)` for an amount, in the business's currency (never its code, such as EUR); `fmt.number(value)` and \
`fmt.percent(value)`, 21 for 21 % (with at most three decimals). They write them as the language does: in Spanish 1 de diciembre de 2026, 1.234,50 € \
and 21,5 %, in English December 1, 2026 and €1,234.50. Write the sentence as a person would say it, whole and correct in \
that language. An all-time report has `params["date_from"]` and `params["date_to"]` null: write no period.
- What the code prints never reaches the person: when the code shows nothing or fails, `run_code` tells you what it \
printed. What `show` shows is the block the person reads: the answer, never a check of the data (its columns, its \
values or its rows as they come).
- The code has no network: reaching the internet or resolving a name hangs about 20 s and fails, so compute only with \
`data` and `params`. No file but the sources exists."""

RUN_CODE = {
    "type": "function",
    "name": "run_code",
    "description": "Runs the code on the business's data and says what it showed, or its error.",
    "parameters": {
        "type": "object",
        "properties": {"code": {"type": "string", "description": "The whole Python (pandas) of the block."}},
        "required": ["code"],
    },
}
#: The codes the model may run for one block: a code that only looks at the data (it shows nothing) does not take the
#: correction of the one that follows it.
RUNS = 3
#: The failures a corrected code may fix; the rest (data, permissions, the function) are the block's as they are.
CODE_FAILURES = frozenset({"code_error", "timeout", "output_too_large", "bad_request"})
#: A change starts from the block as it is: what it answers stays what is calculated, and the change is said apart.
CHANGE = (
    "The block already answers it with this code:\n```python\n{code}\n```\n"
    "Start from this code and apply only this change the person asked for: «{change}». Keep what it calculates and "
    "the same kind of output (its chart or its table), and all the change does not touch: its grouping, its figures "
    "and its texts; a source the change adds is in `data` for it."
)


@dataclass(frozen=True)
class Asked:
    """A block to write: what it answers (for a change, the change asked), its data as the person may read it, the
    code's ``params`` and, for a change, what the block it changes answers and its code."""

    request: str
    data: str
    params: dict
    before: tuple[str, str] | None = None


@dataclass(frozen=True)
class Written:
    code: str
    #: The outcome of its last run, as ``reports.block.record`` keeps it.
    outcome: dict
    #: Whether a first code failed and the second came right.
    corrected: bool


class NotWritten(Exception):
    """No code came: ``reason`` says why (the plan's messages spent, the door away, an answer without a code)."""

    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


def write(hub: str, asked: Asked, run: Callable[[str], dict], for_call: once.ForCall | None = None) -> Written:
    """The code of ``asked`` written by the model and run with ``run`` (which answers its outcome); a code that fails
    in itself is told to the model, which writes another, up to ``RUNS``. ``for_call``: the chat's call it is written
    for, if any."""
    messages: list[dict] = [{"role": "user", "content": _request(asked)}]
    call = _code_call(hub, messages, for_call)
    code, outcome = _ran(call, run)
    runs = 1
    while _its_code(outcome) and runs < RUNS:
        messages = [*messages, _called(call), _told(call, outcome)]
        call = _code_call(hub, messages, call["continuation"])
        code, outcome = _ran(call, run)
        runs += 1
    return Written(code, outcome, corrected=runs > 1 and outcome["status"] != "failed")


def _ran(call: dict, run: Callable[[str], dict]) -> tuple[str, dict]:
    code = json.loads(call["arguments"] or "{}").get("code") or ""
    return code, run(code)


def _its_code(outcome: dict) -> bool:
    """Whether ``outcome`` failed in the code itself, which a corrected code may mend."""
    return outcome["status"] == "failed" and outcome.get("error_code") in CODE_FAILURES


def _code_call(hub: str, messages: list[dict], continuation: str | once.ForCall | None) -> dict:
    try:
        answer = once.turn(hub, messages=messages, tools=[RUN_CODE], instructions=WRITE, continuation=continuation)
    except once.Failed as failed:
        raise NotWritten(failed.code if failed.code == "assistant.quota_exceeded" else "assistant.unavailable") from None
    call = next((call for call in answer.calls if call["name"] == "run_code"), None)
    if call is None:
        raise NotWritten("code_error")
    return {**call, "continuation": answer.continuation}


def _request(asked: Asked) -> str:
    """What the model is asked to calculate; for a change, what the block answers, then its code and the change."""
    answers = asked.before[0] if asked.before else asked.request
    said = [f"Calculate: {answers}", f"Data: {asked.data}", f"params: {json.dumps(asked.params, ensure_ascii=False)}"]
    if asked.before is not None:
        said.append(CHANGE.format(code=asked.before[1], change=asked.request))
    return "\n\n".join(said)


def _called(call: dict) -> dict:
    function = {"name": call["name"], "arguments": call["arguments"]}
    return {"role": "assistant", "content": "", "tool_calls": [{"id": call["call_id"], "type": "function", "function": function}]}


def _told(call: dict, outcome: dict) -> dict:
    """What the model hears of a code that failed: its error and what it printed, which the person never sees."""
    error = {
        "kind": outcome.get("error_code"),
        "error": outcome.get("traceback") or outcome.get("error_message"),
        "printed": outcome.get("stdout", ""),
    }
    return {"role": "tool", "tool_call_id": call["call_id"], "content": json.dumps(error, ensure_ascii=False)}
