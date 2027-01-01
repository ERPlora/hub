"""Calculating a block: the Hub reads its data with the permissions of whoever asks, has its code written on its own
side by the model (erplora.com's door, faked here), the isolated function runs it on the business's own tenant, and
the outcome is kept with the block. The code never leaves the Hub: what the screen and the chat hear is the result, or
why it failed in plain words. Recalculating runs the code kept, with the data of the moment. No transaction is open
while the model or the function works.

These tests commit what they write: the operations read and keep apart from their own thread
(``base.outbound.apart``), and another thread's connection does not see a test's transaction."""

import csv
import datetime as dt
import io
import json
import uuid
from collections import Counter
from decimal import Decimal

import pytest
from django.db import connections
from live.context import system_context
from live.errors import NotFound
from live.models import OutboxEvent
from live.operations import get

from apps.customer.models import Customer
from apps.expense.models import Expense
from apps.invoice.tests.conftest import ISSUER
from apps.reports import events, periods, runner
from apps.reports.models import Block, Report
from apps.reports.schemas import RunnerAnswer
from apps.sale.models.sales import Sale
from base.assistant import once
from base.models import Hub
from base.tenancy.context import use_hub
from base.tenancy.tests import hubs

from .conftest import HUB_DB_COMMITTED, A, B, ctx_for, person_ctx, run

pytestmark = HUB_DB_COMMITTED

CODE = 'show.figure("Customers", len(data["customers"]))'
#: A code that fails in itself: the customers have no such column.
WRONG_CODE = 'show.figure("Customers", data["customers"]["amount"].sum())'
FIGURE = {"type": "figure", "label": "Customers", "value": 2, "format": "number"}


class Function:
    """The isolated function, as the Hub sees it: what it was sent, and what it answers each time."""

    def __init__(self, *answers: dict) -> None:
        self.answers = list(answers)
        self.calls: list[tuple[dict, str]] = []
        self.held: list[bool] = []

    def __call__(self, event: dict, *, tenant: str) -> RunnerAnswer:
        self.calls.append((event, tenant))
        # Nothing of the business's database is held while the function works.
        self.held.append(any(connections[alias].in_atomic_block for alias in (hubs.HUB_A_ALIAS, hubs.HUB_B_ALIAS)))
        return RunnerAnswer.model_validate(self.answers.pop(0))

    def table(self, call: int = 0, source: str = "customers") -> list[dict]:
        return list(csv.DictReader(io.StringIO(self.calls[call][0]["sources"][source]["content"])))


def done(*outputs: dict) -> dict:
    return {"ok": True, "outputs": list(outputs or [FIGURE]), "stdout": "", "duration_ms": 420}


def failed(message: str = "KeyError: 'total'") -> dict:
    error = {"kind": "code_error", "message": message, "traceback": f"Traceback (most recent call last):\n{message}"}
    return {"ok": False, "error": error, "stdout": "", "duration_ms": 30}


def shown(*outputs: dict, stdout: str = "2\n") -> dict:
    """The function's answer to a code that ran to its end and showed ``outputs``, which may be none."""
    return {"ok": True, "outputs": list(outputs), "stdout": stdout, "duration_ms": 420}


#: What a code that ran to its end shows when it shows nothing a person can read: no piece, or only a blank sentence.
SHOWS_NOTHING = [[], [{"type": "text", "text": " "}]]


@pytest.fixture
def function(monkeypatch, settings):
    settings.REPORTS_RUNNER_FUNCTION = "erplora-test-reports-runner"

    def answering(*answers: dict) -> Function:
        fake = Function(*answers)
        monkeypatch.setattr(runner, "invoke", fake)
        return fake

    return answering


def notebook(**fields) -> Report:
    return Report.objects.create(title="Customers", saved_at=dt.datetime(2026, 11, 30, tzinfo=dt.UTC), **fields)


class Door:
    """erplora.com's door for a turn answered at once, as the writer of a block's code reaches it: each turn answered
    with ``run_code`` and the next code queued, or with the next failure; and what it was sent."""

    def __init__(self) -> None:
        self.codes: list = []
        self.sent: list[dict] = []

    def __call__(self, hub: str, **turn) -> once.Answer:
        self.sent.append({"hub": hub, **turn})
        code = self.codes.pop(0)
        if isinstance(code, Exception):
            raise code
        call = {"call_id": f"c{len(self.sent)}", "name": "run_code", "arguments": json.dumps({"code": code})}
        return once.Answer("", [call], f"next-{len(self.sent)}")


@pytest.fixture(autouse=True)
def door(monkeypatch) -> Door:
    fake = Door()
    monkeypatch.setattr(once, "turn", fake)
    return fake


def ask(report: Report, ctx, *, code: str = CODE, codes=None, block_id=None, request: str = "How many customers",
        key="customers", params=None, for_call=None, title=None, again=False, period=None):
    """The chat's request for a block, in words, with the code(s) the door will answer for it."""
    once.turn.codes.extend(codes or [code])
    data = {"report_id": str(report.pk), "block_id": str(block_id) if block_id else None, "request": request,
            "sources": [{"key": key, "params": params or {}}], "for_call": for_call, "title": title, "again": again,
            "period": period}
    op = get("reports.block.run")
    return op(ctx, op.input.model_validate(data))


def test_a_new_notebook_reads_any_list_of_the_apps_on_and_its_writer_hears_of_it_with_its_columns(function, door, ana):
    """«Compare my customers with this month's expenses» in a notebook opened with nothing: Reports names no list of
    Expenses, and the code is written knowing the period does not filter it."""
    Customer.objects.create(name="Ana García")
    Expense.objects.create(
        status="confirmed", supplier_name="Iberdrola", issue_date=dt.date(2026, 12, 3), total=12100,
        file_key="expenses/e1", file_name="e1.pdf", file_type="application/pdf", file_size=1, file_sha256="e" * 64,
    )
    fn = function(done())
    once.turn.codes.append(CODE)
    data = {"report_id": str(notebook(period="this_month").pk), "request": "Compare my customers with the expenses",
            "sources": [{"key": "customers"}, {"key": "expense.expense.list"}]}
    op = get("reports.block.run")
    block = op(person_ctx(ana), op.input.model_validate(data))
    assert block.result.status == "done"
    [expense] = fn.table(0, "expense.expense.list")
    assert (expense["supplier_name"], expense["total"], expense["issue_date"]) == ("Iberdrola", "121.00", "2026-12-03")
    said = door.sent[0]["messages"][0]["content"]
    assert '"expense.expense.list" with {}: Expenses; it has no dates of the period. Columns: id (id), title (text)' in said


def recalculate(block_id, ctx):
    op = get("reports.block.recalculate")
    return op(ctx, op.input.model_validate({"id": str(block_id)}))


def told(block) -> dict:
    return json.loads(block.told)


# Asking


def test_a_block_asked_in_words_has_its_code_written_on_the_hub_and_run_on_the_businesss_tenant(function, door, ana, hub_a):
    Customer.objects.create(name="Ana García", total_spent=1550)
    Customer.objects.create(name="Bea López")
    fn = function(done())
    block = ask(notebook(period="this_month"), person_ctx(ana))
    [(event, tenant)] = fn.calls
    assert (tenant, event["code"], event["timeout_seconds"]) == (str(hub_a.pk), CODE, runner.CODE_SECONDS)
    assert [row["name"] for row in fn.table()] == ["Ana García", "Bea López"]
    assert set(event["params"]) == {"period", "date_from", "date_to", "period_in_words", "today", "language", "currency"}
    assert event["params"]["period"] == "this_month"
    assert fn.held == [False]
    [turn] = door.sent
    assert turn["hub"] == "tenant-a" and "total_spent (amount)" in turn["messages"][0]["content"]
    assert (block.result.status, block.result.outputs[0].value) == ("done", 2)
    kept = Block.objects.get(pk=block.id)
    assert (kept.calculated_by, kept.code) == (ana.person, CODE)
    assert CODE not in block.model_dump_json() and CODE not in block.told
    assert told(block)["ok"] is True and told(block)["block_id"] == str(block.id)
    assert list(OutboxEvent.objects.values_list("name", flat=True)) == [events.BLOCK_CALCULATED]


def test_a_code_that_fails_is_corrected_on_the_hub_in_the_same_request(function, door, ana):
    Customer.objects.create(name="Ana García")
    function(failed(), done())
    block = ask(notebook(), person_ctx(ana), codes=['data["customers"]["total"]', CODE])
    assert (block.result.status, block.result.corrected, told(block)["ok"]) == ("done", True, True)
    assert door.sent[1]["continuation"] == "next-1" and "KeyError" in door.sent[1]["messages"][-1]["content"]
    assert (Block.objects.count(), Block.objects.get().code) == (1, CODE)


def test_a_block_asked_in_the_chat_is_calculated_within_the_message_the_chat_already_spent(function, door, ana):
    """The first turn of the calculation names the chat's call and its continuation (``for_call``), so erplora.com
    counts it in the person's request; the correction answers its own tool with its own continuation."""
    Customer.objects.create(name="Ana García")
    function(failed(), done())
    chat = {"continuation": "chat-pass", "call_id": "call_7"}
    ask(notebook(), person_ctx(ana), codes=['data["customers"]["total"]', CODE], for_call=chat)
    first, correction = door.sent
    assert first["continuation"] == once.ForCall(continuation="chat-pass", call_id="call_7")
    assert correction["continuation"] == "next-1"


def test_a_block_asked_without_the_chat_s_call_is_a_turn_of_its_own(function, door, ana):
    Customer.objects.create(name="Ana García")
    function(done())
    ask(notebook(), person_ctx(ana))
    assert door.sent[0]["continuation"] is None


def test_a_code_that_fails_again_is_said_in_plain_words_and_its_error_stays_on_the_hub(function, ana):
    Customer.objects.create(name="Ana García")
    function(failed(), failed(), failed())
    block = ask(notebook(), person_ctx(ana), codes=["wrong", "still wrong", "wrong again"])
    assert (block.result.status, block.result.error.reason) == ("failed", "code_error")
    assert block.result.error.message == "This block could not be calculated."
    assert told(block)["error"] == {"reason": "code_error", "message": "This block could not be calculated."}
    assert "KeyError" not in block.model_dump_json() and "KeyError" not in block.told
    assert "KeyError" in Block.objects.get().traceback


@pytest.mark.parametrize("outputs", SHOWS_NOTHING)
def test_a_code_that_shows_nothing_is_corrected_on_the_hub_in_the_same_request(function, door, ana, outputs):
    Customer.objects.create(name="Ana García")
    function(shown(*outputs), done())
    block = ask(notebook(), person_ctx(ana), codes=['print(len(data["customers"]))', CODE])
    assert (block.result.status, block.result.corrected) == ("done", True)
    assert json.loads(door.sent[1]["messages"][-1]["content"])["kind"] == "code_error"


def customers_block(sources=None) -> tuple[Report, Block]:
    """A notebook with one block, «Customers», calculated with the code ``OLD``, and a customer to calculate it on."""
    Customer.objects.create(name="Ana García")
    report = notebook()
    kept = sources or [{"key": "customers"}]
    return report, Block.objects.create(report=report, position=1, request="Customers", code="OLD", sources=kept)


def test_a_block_whose_own_code_failed_is_asked_again_from_its_request_and_its_data(function, door, ana):
    """«Retry» on a block that could not be calculated ran the code that had failed, which failed again the same way.
    Asked again, its code is written anew from what was asked and with its own data, never from the code that failed,
    and the block keeps its place."""
    report, kept = customers_block()
    Block.objects.filter(pk=kept.pk).update(code=WRONG_CODE)
    function(done())
    again = ask(report, person_ctx(ana), block_id=kept.pk, request="Customers", again=True)
    asked = door.sent[0]["messages"][0]["content"]
    assert asked.startswith("Calculate: Customers") and WRONG_CODE not in asked and "Start from this code" not in asked
    assert (again.id, again.request, again.result.status) == (kept.pk, "Customers", "done")
    assert [(block.code, block.sources) for block in Block.objects.all()] == [(CODE, [{"key": "customers", "params": {}}])]


def test_a_change_gives_the_model_the_block_s_code_on_the_hub_and_keeps_the_rewritten_one(function, door, ana):
    report, kept = customers_block()
    function(done())
    changed = ask(report, person_ctx(ana), block_id=kept.pk, request="Customers, by name", code="NEW")
    asked = door.sent[0]["messages"][0]["content"]
    assert "OLD" in asked and "Calculate: Customers\n" in asked and "«Customers, by name»" in asked
    assert (changed.id, Block.objects.get().code) == (kept.pk, "NEW")


def test_a_change_keeps_the_block_s_title_and_the_data_it_reads_whatever_the_chat_sends(function, door, ana):
    """A change is what the person asked of the block: it stays the block it was, with its title and its sources. The
    chat's sources for it never take the place of the block's own: a list it names that the block does not read is
    read with them."""
    sources = [{"key": "customers", "params": {"search": "Ana"}}]
    report, kept = customers_block(sources)
    called = function(done())
    changed = ask(report, person_ctx(ana), block_id=kept.pk, request="Lowest first", key="customers", code="NEW")
    assert (changed.request, Block.objects.get().request, Block.objects.get().sources) == ("Customers", "Customers", sources)
    assert list(called.calls[0][0]["sources"]) == ["customers"]
    assert '"customers" with {"search": "Ana"}' in door.sent[0]["messages"][0]["content"]


def test_a_change_that_asks_for_data_the_block_does_not_read_adds_it_and_the_block_calculates_from_then_on(
    function, door, ana
):
    """A block asked with only part of what it compares (the customers, to compare with the expenses) could never be
    calculated, and a change could not mend it: the change reads the data it adds with the block's own, and keeps it."""
    Expense.objects.create(
        status="confirmed", supplier_name="Iberdrola", issue_date=dt.date(2026, 12, 3), total=12100,
        file_key="expenses/e1", file_name="e1.pdf", file_type="application/pdf", file_size=1, file_sha256="e" * 64,
    )
    report, kept = customers_block()
    Block.objects.filter(pk=kept.pk).update(status="failed", error_code="code_error", error_message="Not calculated.")
    called = function(done(), done())
    once.turn.codes.append("NEW")
    data = {"report_id": str(report.pk), "block_id": str(kept.pk), "request": "Compare them with the expenses",
            "sources": [{"key": "expense.expense.list"}]}
    op = get("reports.block.run")
    changed = op(person_ctx(ana), op.input.model_validate(data))
    assert list(called.calls[0][0]["sources"]) == ["customers", "expense.expense.list"]
    assert [row["supplier_name"] for row in called.table(0, "expense.expense.list")] == ["Iberdrola"]
    assert '"expense.expense.list" with {}: Expenses' in door.sent[0]["messages"][0]["content"]
    block = Block.objects.get()
    assert (changed.result.status, block.code, block.request) == ("done", "NEW", "Customers")
    assert block.sources == [{"key": "customers", "params": {}}, {"key": "expense.expense.list", "params": {}}]
    assert recalculate(kept.pk, person_ctx(ana)).result.status == "done"
    assert list(called.calls[1][0]["sources"]) == ["customers", "expense.expense.list"]


def test_a_change_adds_data_only_up_to_what_a_block_holds(function, door, ana):
    full = [{"key": key, "params": {}} for key in ("customers", "products", "invoices", "cash_sessions")]
    report, kept = customers_block(full)
    called = function(done())
    once.turn.codes.append("NEW")
    data = {"report_id": str(report.pk), "block_id": str(kept.pk), "request": "With the expenses too",
            "sources": [{"key": "expense.expense.list"}]}
    op = get("reports.block.run")
    op(person_ctx(ana), op.input.model_validate(data))
    assert list(called.calls[0][0]["sources"]) == ["customers", "products", "invoices", "cash_sessions"]
    assert Block.objects.get().sources == full


def test_a_change_that_asks_for_data_the_person_may_not_read_says_so_and_leaves_the_block_reading_its_own(
    function, door, ana
):
    """A block that calculates stays one: the data a change could not add is not kept with it, so opening the report
    again reads the block's own and calculates."""
    report, kept = customers_block()
    called = function(done())
    ctx = person_ctx(ana)
    ctx = type(ctx)(scope=ctx.scope, actor=ctx.actor, permissions=ctx.permissions - {"expense.view"}, language="en")
    data = {"report_id": str(report.pk), "block_id": str(kept.pk), "request": "Compare them with the expenses",
            "sources": [{"key": "expense.expense.list"}]}
    op = get("reports.block.run")
    changed = op(ctx, op.input.model_validate(data))
    block = Block.objects.get()
    assert (changed.result.error.reason, door.sent, called.calls) == ("source_forbidden", [], [])
    assert (block.request, block.code, block.sources) == ("Customers", "OLD", [{"key": "customers", "params": {}}])
    assert recalculate(kept.pk, ctx).result.status == "done"
    assert list(called.calls[0][0]["sources"]) == ["customers"]


def test_a_change_renames_the_block_only_when_the_person_asks_for_it(function, door, ana):
    report, kept = customers_block()
    function(done())
    renamed = ask(report, person_ctx(ana), block_id=kept.pk, request="Call it Our customers", title="Our customers")
    assert (renamed.request, Block.objects.get().request) == ("Our customers", "Our customers")


def test_a_new_block_is_kept_without_the_period_the_chat_named_and_the_code_hears_what_was_asked(function, door, ana):
    """«How much did I sell this month?» gave a block titled «Ventas del mes» five times in thirteen, though the chat is
    told to leave the period out: set to «This year», the report read «Ventas del mes» over the figures of the year.
    The code is still written from what was asked; a title the person asks for keeps its period."""
    Customer.objects.create(name="Ana García")
    function(done(), done())
    block = ask(notebook(period="this_month"), person_ctx(ana), request="Ventas del mes")
    assert (block.request, Block.objects.get().request) == ("Ventas", "Ventas")
    assert "Calculate: Ventas del mes\n" in door.sent[0]["messages"][0]["content"]
    named = ask(notebook(period="this_month"), person_ctx(ana), request="Ventas del mes", title="Ventas del mes")
    assert named.request == "Ventas del mes"


# The period a question names

#: The 1st of January of 2027 on the business's clock: «December» and «last month» are the same month, of last year.
NEW_YEAR = dt.datetime(2027, 1, 1, 11, 0, tzinfo=dt.UTC)
DECEMBER = {"period": "custom", "period_from": "2026-12-01", "period_to": "2026-12-31"}


def period_of(report: Report) -> dict:
    report.refresh_from_db()
    days = (report.period_from, report.period_to)
    return {"period": report.period} | ({"period_from": str(days[0]), "period_to": str(days[1])} if all(days) else {})


@pytest.mark.parametrize(
    ("named", "days"),
    [
        (DECEMBER, ("2026-12-01", "2026-12-31")),
        ({"period": "last_month"}, ("2026-12-01", "2026-12-31")),
        ({"period": "last_year"}, ("2026-01-01", "2026-12-31")),
        ({"period": "this_year"}, ("2027-01-01", "2027-01-01")),
        ({"period": ""}, (None, None)),
    ],
)
def test_the_period_a_question_names_becomes_the_reports_before_its_block_is_calculated(
    function, door, ana, monkeypatch, named, days
):
    """«¿Cuánto vendimos en diciembre?» on the 1st of January, in a new report on «This month», gave a block titled
    «Ventas de diciembre de 2026» over what was sold that day. The period the question names is the report's from then
    on, for every block, and the block counts it; its title names no period."""
    monkeypatch.setattr(periods, "now", lambda: NEW_YEAR)
    Customer.objects.create(name="Ana García")
    fn = function(done())
    report = notebook(period="this_month")
    block = ask(report, person_ctx(ana), request="Ventas de diciembre de 2026", period=named)
    [(event, _tenant)] = fn.calls
    assert (event["params"]["period"] or "", event["params"]["date_from"], event["params"]["date_to"]) == (
        named["period"], *days
    )
    assert period_of(report) == named
    assert block.report_period.model_dump(mode="json", exclude_none=True) == named
    assert block.request == "Ventas"
    assert told(block)["report_period"] == named
    assert list(OutboxEvent.objects.values_list("name", flat=True)) == [events.REPORT_UPDATED, events.BLOCK_CALCULATED]


def test_a_change_that_names_a_period_sets_it_as_the_reports_and_the_block_keeps_its_title(function, door, ana, monkeypatch):
    """«Ahora del año pasado» over a block: the report counts last year for every block, this one with it."""
    monkeypatch.setattr(periods, "now", lambda: NEW_YEAR)
    report, kept = customers_block()
    fn = function(done())
    block = ask(report, person_ctx(ana), block_id=kept.pk, request="Ahora del año pasado", period={"period": "last_year"})
    [(event, _tenant)] = fn.calls
    assert (event["params"]["date_from"], event["params"]["date_to"]) == ("2026-01-01", "2026-12-31")
    assert period_of(report) == {"period": "last_year"}
    assert (block.request, block.report_period.period) == ("Customers", "last_year")


def test_a_change_of_a_block_that_is_no_more_leaves_the_reports_period_as_it_was(function, door, ana):
    report = notebook(period="this_month")
    function()
    with pytest.raises(NotFound):
        ask(report, person_ctx(ana), block_id=uuid.uuid4(), request="Now last year", period={"period": "last_year"})
    assert period_of(report) == {"period": "this_month"}


def test_a_question_with_no_period_or_the_reports_own_leaves_the_report_as_it_was(function, door, ana, monkeypatch):
    monkeypatch.setattr(periods, "now", lambda: NEW_YEAR)
    Customer.objects.create(name="Ana García")
    function(done(), done())
    report = notebook(period="last_month")
    said = ask(report, person_ctx(ana), period={"period": "last_month"})
    unsaid = ask(report, person_ctx(ana))
    assert period_of(report) == {"period": "last_month"}
    assert said.report_period.period == unsaid.report_period.period == "last_month"
    assert "report_period" not in told(said) and "report_period" not in told(unsaid)
    assert events.REPORT_UPDATED not in OutboxEvent.objects.values_list("name", flat=True)


def test_a_change_of_a_block_whose_list_no_longer_takes_its_data_leaves_it_as_it_was(function, door, ana):
    gone = [{"key": "customers", "params": {"no_such_filter": 1}}]
    report, kept = customers_block(gone)
    called = function()
    changed = ask(report, person_ctx(ana), block_id=kept.pk, request="Lowest first")
    block = Block.objects.get()
    assert (block.request, block.code, block.sources) == ("Customers", "OLD", gone)
    assert (changed.result.error.reason, door.sent, called.calls) == ("source_unavailable", [], [])


@pytest.mark.parametrize(
    ("failure", "reason", "message"),
    [
        (once.Failed("assistant.quota_exceeded", False, 402), "assistant.quota_exceeded",
         "You have used the assistant's messages in your plan this month."),
        (once.Failed("assistant.unreachable", True), "assistant.unavailable",
         "The calculation could not be done right now: try again in a moment."),
    ],
)
def test_without_a_code_from_the_model_nothing_is_run_and_the_block_says_why(function, ana, failure, reason, message):
    Customer.objects.create(name="Ana García")
    fn = function()
    block = ask(notebook(), person_ctx(ana), codes=[failure])
    assert (block.result.status, block.result.error.reason, block.result.error.message, fn.calls) == (
        "failed", reason, message, []
    )


def test_a_source_the_person_may_not_read_fails_the_block_without_writing_or_running_anything(function, door, ana):
    Customer.objects.create(name="Ana García")
    fn = function()
    ctx = person_ctx(ana, role="hub_admin")
    ctx = type(ctx)(scope=ctx.scope, actor=ctx.actor, permissions=ctx.permissions - {"customer.view"}, language="en")
    block = ask(notebook(), ctx)
    assert (block.result.status, block.result.error.reason, fn.calls, door.sent) == ("failed", "source_forbidden", [], [])
    assert "customers" in block.result.error.message.lower()
    assert told(block)["error"]["reason"] == "source_forbidden"


def test_sources_with_no_rows_leave_the_block_empty_without_writing_or_running_anything(function, door, ana):
    fn = function()
    block = ask(notebook(), person_ctx(ana))
    assert (block.result.status, fn.calls, door.sent) == ("empty", [], [])


def test_the_code_hears_the_businesss_language_and_currency_to_write_its_texts_and_amounts(function, ana, hub_a):
    Hub.objects.filter(pk=hub_a.pk).update(language="es")
    Customer.objects.create(name="Ana García")
    fn = function(done())
    ask(notebook(), person_ctx(ana, language="en"))
    [(event, _tenant)] = fn.calls
    assert (event["params"]["language"], event["params"]["currency"]) == ("es", "EUR")


def test_the_code_hears_the_period_in_the_businesss_words_to_name_it_inside_its_sentence(function, ana, hub_a):
    """«Durante 1 de enero – 25 de diciembre de 2026 se vendieron…»: the period's label does not fit in a sentence."""
    Hub.objects.filter(pk=hub_a.pk).update(language="es")
    Customer.objects.create(name="Ana García")
    fn = function(done())
    ask(notebook(period="custom", period_from=dt.date(2026, 1, 1), period_to=dt.date(2026, 12, 25)), person_ctx(ana))
    [(event, _tenant)] = fn.calls
    assert event["params"]["period_in_words"] == "entre el 1 de enero y el 25 de diciembre de 2026"


def test_a_sentence_that_repeats_the_periods_preposition_is_kept_with_one_also_when_recalculated(function, ana, hub_a):
    """«Entre entre el 1 de diciembre y el 29 de diciembre de 2026 se han vendido…»: the code puts its own before."""
    Hub.objects.filter(pk=hub_a.pk).update(language="es")
    Customer.objects.create(name="Ana García")
    doubled = {"type": "text", "text": "Entre entre el 1 de diciembre y el 29 de diciembre de 2026 se han vendido 257,20 €."}
    function(done(doubled, FIGURE), done(doubled, FIGURE))
    report = notebook(period="custom", period_from=dt.date(2026, 12, 1), period_to=dt.date(2026, 12, 29))
    asked = ask(report, person_ctx(ana))
    again = recalculate(asked.id, person_ctx(ana))
    read = "Entre el 1 de diciembre y el 29 de diciembre de 2026 se han vendido 257,20 €."
    assert [block.result.outputs[0].text for block in (asked, again)] == [read, read]


def test_without_the_function_the_block_fails_with_retry_and_nothing_is_calculated_in_the_hub(settings, ana):
    settings.REPORTS_RUNNER_FUNCTION = ""
    Customer.objects.create(name="Ana García")
    block = ask(notebook(), person_ctx(ana))
    assert (block.result.status, block.result.error.reason) == ("failed", "runner_unavailable")


# What the waste cost

WASTE_COST = """lost = data["inventory.movement.list"]
cost = (-lost["qty"] * lost["unit_cost"]).groupby(lost["product_name"]).sum()
show.table(cost.reset_index(name="Cost"), formats={"Cost": "currency"})"""


def test_what_the_waste_cost_is_what_each_product_cost_when_it_was_written_off(function, ana, factory_data):
    """«How much did this month's waste cost?»: 3 kg of a loin of 10.00 the kilo are 30.00, whatever it costs since and
    also once it left the catalog; what a product without a cost lost goes without one, never as free."""
    products = {}
    for name, cost in (("Loin", 1000), ("Ham", 0)):
        data = {"name": name, "sku": name.upper(), "price": 2000, "cost": cost, "unit": "kg", "initial_stock": "3.75",
                "tax_category_key": "restaurant.food"}
        products[name] = run("inventory.product.create", data, system_context(A)).id
        run("inventory.stock.write_off", {"product": name, "qty": "3", "reason": "Broken"}, system_context(A))
    run("inventory.product.update", {"id": products["Loin"], "cost": 1500}, system_context(A))
    run("inventory.product.delete", {"id": products["Loin"]}, system_context(A))
    fn = function(done())
    key = "inventory.movement.list"
    block = ask(notebook(period="this_month"), person_ctx(ana), code=WASTE_COST, request="What the waste cost", key=key,
                params={"movement_type": "write_off"})
    assert block.result.status == "done"
    rows = {row["product_name"]: row for row in fn.table(source=key)}
    assert {name: (row["qty"], row["unit_cost"]) for name, row in rows.items()} == {
        "Loin": ("-3.000", "10.00"),
        "Ham": ("-3.000", ""),
    }


# What sells most and least

TOP_PRODUCTS = """sold = data["sale_lines"].groupby("name")["quantity"].sum().sort_values(ascending=False)
show.text(f"{sold.index[0]} sells the most and {sold.index[-1]} the least.")
show.chart(sold, kind="list", title="Units sold")"""


def charge(key: str, *lines: tuple[str, str], method: str = "card"):
    data = {"idempotency_key": key, "lines": [{"product": sku, "quantity": quantity} for sku, quantity in lines]}
    return run("sale.sale.complete", {**data, "payments": [{"method": method}]})


def products() -> None:
    for name, sku, price in (("Coffee", "COF", 150), ("Lunch", "LUN", 1200), ("Water", "WAT", 100)):
        data = {"name": name, "sku": sku, "price": price, "tax_category_key": "restaurant.drink"}
        run("inventory.product.create", data, system_context(A))


def test_a_block_asked_how_much_of_a_product_was_sold_reads_its_lines_instead_of_finding_no_data(function, ana, factory_data):
    """«How many Coffee did I sell today and for how much?»: the chat searches the lines of the sales by its name."""
    products()
    charge("one-product-0001", ("COF", "3"), ("LUN", "2"))
    charge("one-product-0002", ("WAT", "1"))
    fn = function(done())
    block = ask(notebook(period="today"), person_ctx(ana), key="sale_lines", params={"search": "Coffee"})
    assert block.result.status == "done"
    assert [(row["name"], row["line_total"]) for row in fn.table(source="sale_lines")] == [("Coffee", "4.50")]


def test_the_products_that_sell_most_and_least_are_calculated_from_the_lines_of_the_sales(function, ana, factory_data):
    products()
    charge("top-products-0001", ("COF", "3"), ("LUN", "2"))
    charge("top-products-0002", ("COF", "1"), ("WAT", "1"))
    ranking = {"type": "chart", "kind": "list", "title": "Units sold", "labels": ["Coffee", "Lunch", "Water"],
               "values": [4.0, 2.0, 1.0]}
    fn = function(done({"type": "text", "text": "Coffee sells the most and Water the least."}, ranking))
    asked = "Which products sell the most and which the least?"
    block = ask(notebook(period="this_month"), person_ctx(ana), code=TOP_PRODUCTS, request=asked, key="sale_lines")
    [(event, _tenant)] = fn.calls
    assert (event["code"], list(event["sources"])) == (TOP_PRODUCTS, ["sale_lines"])
    sold = Counter()
    for row in fn.table(source="sale_lines"):
        sold[row["name"]] += float(row["quantity"])
    assert sold.most_common() == [("Coffee", 4.0), ("Lunch", 2.0), ("Water", 1.0)]
    assert (block.request, block.result.status) == (asked, "done")
    assert block.result.outputs[1].labels == ["Coffee", "Lunch", "Water"]


def test_a_block_asked_in_spanish_for_the_sales_in_cash_or_by_card_reads_them_instead_of_finding_no_data(
    function, ana, factory_data
):
    """One sale in cash and three by card today: the chat keeps the method as the sales list shows it in Spanish."""
    products()
    run("cash_register.session.open", {"opening_balance": 10000})
    charge("in-cash-0001", ("LUN", "1"), method="cash")
    for n in range(1, 4):
        charge(f"by-card-000{n}", ("COF", "1"))
    fn = function(done(), done())
    spanish, report = person_ctx(ana, language="es"), notebook(period="today")
    in_cash = ask(report, spanish, key="sales", params={"payment_method_name": "Efectivo"})
    by_card = ask(report, spanish, key="sales", params={"payment_method_name": "Tarjeta"})
    assert (in_cash.result.status, by_card.result.status) == ("done", "done")
    assert [row["total"] for row in fn.table(0, "sales")] == ["12.00"]
    assert [row["total"] for row in fn.table(1, "sales")] == ["1.50", "1.50", "1.50"]


# How long the kitchen takes

KITCHEN_TIME = """tickets = data["kitchen.ticket.list"].dropna(subset=["ready_at"])
minutes = (tickets["ready_at"] - tickets["received_at"]).dt.total_seconds().mean() / 60
show.figure("Average time to get a ticket out (min)", minutes, format="number")"""


def through_the_kitchen(monkeypatch, label: str, received: dt.datetime, started: int, ready: int, served: int) -> None:
    """A ticket made by hand in Kitchen at ``received``, started, made ready and served that many minutes after it."""
    with monkeypatch.context() as clock:
        clock.setattr("django.utils.timezone.now", lambda: received)
        run("kitchen.ticket.create", {"label": label, "items": [{"name": "Burger"}]})
        for step, minutes in (("start", started), ("ready", ready), ("serve", served)):
            moment = received + dt.timedelta(minutes=minutes)
            clock.setattr("django.utils.timezone.now", lambda moment=moment: moment)
            run(f"kitchen.ticket.{step}", {"ticket": label})


def test_the_average_time_the_kitchen_takes_to_get_a_ticket_out_is_calculated_from_its_tickets(
    function, door, ana, monkeypatch
):
    """«What is the average time the kitchen takes to get the orders out?»: each ticket of Kitchen comes with when it
    was received, started, made ready and served, so the block calculates it instead of finding no data to answer."""
    lunch = dt.datetime(2026, 12, 5, 13, 0, tzinfo=dt.UTC)
    through_the_kitchen(monkeypatch, "Table 1", lunch, 2, 10, 12)
    through_the_kitchen(monkeypatch, "Table 2", lunch + dt.timedelta(minutes=5), 1, 20, 25)
    fn = function(done({"type": "figure", "label": "Average time to get a ticket out (min)", "value": 15, "format": "number"}))
    asked = "Average time the kitchen takes to get the orders out"
    block = ask(notebook(), person_ctx(ana), code=KITCHEN_TIME, request=asked, key="kitchen.ticket.list")
    assert block.result.status == "done"
    [(event, _tenant)] = fn.calls
    assert (event["code"], list(event["sources"])) == (KITCHEN_TIME, ["kitchen.ticket.list"])
    tickets = fn.table(source="kitchen.ticket.list")
    out = [dt.datetime.fromisoformat(row["ready_at"]) - dt.datetime.fromisoformat(row["received_at"]) for row in tickets]
    assert sum(out, dt.timedelta()) / len(out) == dt.timedelta(minutes=15)
    assert sorted(row["served_at"][11:16] for row in tickets) == ["14:12", "14:30"]
    said = door.sent[0]["messages"][0]["content"]
    for column in ("started_at (date and time)", "ready_at (date and time)", "served_at (date and time)"):
        assert column in said, column


# What was sold

SOLD = (
    "One row per sale. Its `revenue` is what it counts as sold, as the Sales figures count it: its total minus what was "
    "refunded of it, also in part, and 0 when it was voided. What was sold is the sum of `revenue`, and the sales sold "
    "are those completed or refunded, never the voided. What was refunded is the sum of `refunded_total`, also of the "
    "sales refunded only in part, which stay completed."
)


def test_what_was_sold_is_what_sales_counts_with_a_sale_refunded_in_part_and_one_voided(function, door, ana, factory_data):
    """«How much did I sell this month?» answered 350,30 € in three new reports where Sales says 346,10 €: a sale
    refunded in part stays completed, and adding up the totals of the completed sales counted what went back. The
    sales come with what each counts as sold, as Sales counts it, and the code is told so."""
    products()
    whole, in_part, voided = (charge(f"sold-000{n}", ("LUN", "1")) for n in range(1, 4))
    allocation = {"payment_id": str(in_part.payments[0].id), "amount": 420}
    run("sale.sale.refund", {"sale_id": str(in_part.id), "reason": "Cold", "allocations": [allocation]})
    run("sale.sale.void", {"sale_id": str(voided.id), "reason": "Wrong table"})
    fn = function(done({"type": "figure", "label": "Sold", "value": 19.8, "format": "currency"}))
    asked = "How much did I sell this month?"
    block = ask(notebook(period="this_month"), person_ctx(ana), key="sales", request=asked)
    assert block.result.status == "done"
    sold = {row["status"]: row["revenue"] for row in fn.table(source="sales") if row["number"] != whole.number}
    assert sold == {"completed": "7.80", "voided": "0.00"}
    revenue = sum(Decimal(row["revenue"]) for row in fn.table(source="sales"))
    figures = run("sale.sale.stats", {})
    assert revenue == Decimal(figures.total_revenue) / 100 == Decimal("19.80")
    refunded = sum(Decimal(row["refunded_total"]) for row in fn.table(source="sales"))
    assert refunded == Decimal(figures.refunded_total) / 100 == Decimal("4.20")
    assert SOLD in door.sent[0]["messages"][0]["content"]


#: What the model that writes the code hears of what each line sold.
LINES_SOLD = (
    "Its `revenue` is what it counts as sold, as the Sales figures count it: its `line_total` minus its share of what "
    "its sale's refunds gave back, also in part, and 0 when its sale was voided. What a product or a category sold is "
    "the sum of `revenue`, and the lines of all the sales add up to what Sales says was sold."
)


def test_what_each_product_sold_adds_up_to_what_sales_counts_with_a_line_given_back_and_a_sale_voided(
    function, door, ana, factory_data
):
    """«Which products sell most by amount?» added up to 350,30 € where Sales says 346,10 €: a sale that took part of a
    line back kept its lines whole. The lines come with what each counts as sold, as Sales counts it, and the code is
    told so."""
    products()
    kept, given_back, voided = (charge(f"lines-sold-000{n}", ("COF", "2"), ("LUN", "1")) for n in range(1, 4))
    coffee = Sale.objects.get(pk=given_back.id).lines.get(name="Coffee")
    allocation = {"payment_id": str(given_back.payments[0].id), "amount": 150}
    back = {"line_id": str(coffee.id), "quantity": "1"}
    run("sale.sale.refund", {"sale_id": str(given_back.id), "reason": "Cold", "allocations": [allocation], "lines": [back]})
    run("sale.sale.void", {"sale_id": str(voided.id), "reason": "Wrong table"})
    fn = function(done({"type": "figure", "label": "Sold", "value": 28.5, "format": "currency"}))
    asked = "Which products sell most by amount?"
    block = ask(notebook(period="this_month"), person_ctx(ana), key="sale_lines", request=asked)
    assert block.result.status == "done"
    sold = Counter()
    for row in fn.table(source="sale_lines"):
        sold[row["name"]] += Decimal(row["revenue"])
    assert sold == {"Coffee": Decimal("4.50"), "Lunch": Decimal("24.00")}
    assert sum(sold.values()) == Decimal(run("sale.sale.stats", {}).total_revenue) / 100 == Decimal("28.50")
    assert LINES_SOLD in door.sent[0]["messages"][0]["content"]


#: What the model that writes the code hears of how much of each line was sold.
LINES_UNITS = (
    "Its `sold_quantity` is how much of it counts as sold, in its unit (kilos for what is sold by weight): its "
    "`quantity` minus what came back with its sale's refunds, and 0 when its sale was voided. How much of a product "
    "or a category was sold is the sum of `sold_quantity`, never of `quantity`."
)


def test_the_units_sold_of_a_product_leave_out_those_that_came_back_and_those_of_a_voided_sale(
    function, door, ana, factory_data
):
    """«46 bottles of water for 11,80 €», with the water at 2,00 €: the units added up those that came back and those of
    the voided sales, while the amount took them off. The lines come with how much of each counts as sold, as its
    money does, and the code is told to add those up."""
    products()
    _kept, given_back, voided = (charge(f"units-sold-000{n}", ("WAT", "2")) for n in range(1, 4))
    (water,) = Sale.objects.get(pk=given_back.id).lines.all()
    allocation = {"payment_id": str(given_back.payments[0].id), "amount": 200}
    back = {"line_id": str(water.id), "quantity": "2"}
    run("sale.sale.refund", {"sale_id": str(given_back.id), "reason": "Cold", "allocations": [allocation], "lines": [back]})
    run("sale.sale.void", {"sale_id": str(voided.id), "reason": "Wrong table"})
    fn = function(done({"type": "figure", "label": "Water sold", "value": 2, "format": "number"}))
    asked = "Units and amount sold of water this month"
    block = ask(notebook(period="this_month"), person_ctx(ana), key="sale_lines", request=asked)
    assert block.result.status == "done"
    rows = fn.table(source="sale_lines")
    assert sum(Decimal(row["sold_quantity"]) for row in rows) == Decimal(2)
    assert sum(Decimal(row["revenue"]) for row in rows) == Decimal("2.00")
    assert LINES_UNITS in door.sent[0]["messages"][0]["content"]


#: What the model that writes the code hears of the taxable base and the tax of what was sold.
SALES_TAX = (
    "Its `revenue_base` and `revenue_tax` are the taxable base and the tax of what it counts as sold, as the Sales "
    "figures count them: what its refunds gave back already taken off, and 0 when it was voided. The taxable base and "
    "the tax of what was sold are the sums of `revenue_base` and of `revenue_tax`, never of `tax_total`, which is the "
    "tax it was charged with what went back left in."
)


@pytest.mark.usefixtures("nothing_leaves")
def test_the_tax_of_what_was_sold_is_what_sales_counts_with_a_sale_given_back_in_part(function, door, ana, factory_data):
    """«How many tickets, how much revenue and how much VAT» said 144,19 € of VAT for 346,10 € of revenue, where Sales
    says 31,46 €: each sale came with the tax it was charged, what its refunds gave back left in, so the code added it
    up or took it off by its own reckoning. The sales come with the base and the tax they count as sold, and the code
    is told to add those up."""
    run("invoice.issuer.update", ISSUER)
    products()
    kept, given_back = (charge(f"sold-tax-000{n}", ("WAT", "2")) for n in range(1, 3))
    (water,) = Sale.objects.get(pk=given_back.id).lines.all()
    allocation = {"payment_id": str(given_back.payments[0].id), "amount": 100}
    back = {"line_id": str(water.id), "quantity": "1"}
    run("sale.sale.refund", {"sale_id": str(given_back.id), "reason": "Cold", "allocations": [allocation], "lines": [back]})
    fn = function(done({"type": "figure", "label": "VAT", "value": 0.27, "format": "currency"}))
    asked = "How many tickets, how much revenue and how much VAT of the sales"
    block = ask(notebook(period="this_month"), person_ctx(ana), key="sales", request=asked)
    assert block.result.status == "done"
    rows = fn.table(source="sales")
    figures = run("sale.sale.stats", {})
    tax = sum(Decimal(row["revenue_tax"]) for row in rows)
    base = sum(Decimal(row["revenue_base"]) for row in rows)
    assert (base, tax) == (Decimal(figures.net_total) / 100, Decimal(figures.tax_total) / 100)
    assert tax < sum(Decimal(row["tax_total"]) for row in rows)
    assert SALES_TAX in door.sent[0]["messages"][0]["content"]


# A code that only looks at the data

#: The model's first code for «Sales by payment method in a bar chart» in a new notebook: it only looks at the data.
LOOK = 'print(data["sales"]["payment_method_name"].value_counts().to_dict())'
#: What the reports runner answers it prints on these sales (reports_runner/tests/test_handler.py runs the same code).
LOOKED = "{'Card': 2, 'Cash': 1}\n"
BY_METHOD = """by_method = data["sales"].groupby("payment_method_name")["total"].sum()
show.text("Most of the takings are by card.")
show.chart(by_method, kind="bar", title="Sales by payment method", format="currency")"""
BY_METHOD_CHART = {"type": "chart", "kind": "bar", "title": "Sales by payment method", "labels": ["Card", "Cash"],
                   "values": [13.5, 1.0], "format": "currency"}


def sold_by_method() -> None:
    """Two sales by card and one in cash today."""
    products()
    run("cash_register.session.open", {"opening_balance": 10000})
    charge("by-method-0001", ("COF", "1"))
    charge("by-method-0002", ("LUN", "1"))
    charge("by-method-0003", ("WAT", "1"), method="cash")


def by_method(report: Report, ctx, codes: list[str]):
    return ask(report, ctx, codes=codes, request="Sales by payment method in a bar chart", key="sales")


def test_a_code_that_only_looks_at_the_data_is_no_block_and_the_next_code_hears_what_it_printed(
    function, door, ana, factory_data
):
    """«Sales by payment method in a bar chart» showed the person the model's check of the data («{'Card': 2, …}»)
    instead of the chart: its code that only looked was refused, but the model never heard what it printed, so its next
    code put that check in the block. Now the model hears it, the person never does, and the block is the chart."""
    sold_by_method()
    fn = function(shown(stdout=LOOKED), done({"type": "text", "text": "Most of the takings are by card."}, BY_METHOD_CHART))
    block = by_method(notebook(period="today"), person_ctx(ana), [LOOK, BY_METHOD])
    assert sorted(row["payment_method_name"] for row in fn.table(0, "sales")) == ["Card", "Card", "Cash"]
    heard = json.loads(door.sent[1]["messages"][-1]["content"])
    assert (heard["kind"], heard["printed"]) == ("code_error", LOOKED)
    assert heard["error"] == (
        "The code ran to its end without showing anything. What it printed is only for you and the person never sees "
        "it: now write the code of the block, which shows the answer with show.text and show.figure, then show.chart or "
        "show.table, never a check of the data."
    )
    assert (block.result.status, [output.type for output in block.result.outputs]) == ("done", ["text", "chart"])
    assert Block.objects.get().code == BY_METHOD
    assert "Card': 2" not in block.model_dump_json() and "Card': 2" not in block.told


def test_a_code_that_looked_at_the_data_keeps_its_correction_for_the_code_that_follows(function, door, ana, factory_data):
    """The same request failed with «This block could not be calculated.»: looking at the data took the only
    correction, and the code written after it had none when it failed."""
    sold_by_method()
    function(shown(stdout=LOOKED), failed("KeyError: 'payment_method'"), done(BY_METHOD_CHART))
    block = by_method(notebook(period="today"), person_ctx(ana), [LOOK, 'data["sales"]["payment_method"]', BY_METHOD])
    assert (block.result.status, block.result.corrected) == ("done", True)
    assert "KeyError: 'payment_method'" in json.loads(door.sent[2]["messages"][-1]["content"])["error"]
    assert Block.objects.get().code == BY_METHOD


# The data a notebook was opened with («Analyze» on a list)


def test_every_block_of_a_notebook_opened_from_a_filtered_list_reads_only_the_rows_that_list_showed(
    function, ana, factory_data
):
    products()
    charge("by-card-0001", ("COF", "3"))
    run("cash_register.session.open", {"opening_balance": 10000})
    charge("by-cash-0001", ("LUN", "2"), method="cash")
    report = notebook(period="this_month", sources=[{"key": "sales", "params": {"payment_method_name": "Card"}}])
    fn = function(done(), done(), done(), done())
    ask(report, person_ctx(ana), key="sales")
    # The notebook's own filter rules a block's: it is the data the notebook is about.
    ask(report, person_ctx(ana), key="sales", params={"payment_method_name": "Cash"})
    lines = ask(report, person_ctx(ana), key="sale_lines")
    copy = run("reports.report.duplicate", {"id": str(report.pk)}, person_ctx(ana))
    recalculate(copy.blocks[2].id, person_ctx(ana))
    assert [len(fn.table(call, "sales")) for call in (0, 1)] == [1, 1]
    assert {row["total"] for call in (0, 1) for row in fn.table(call, "sales")} == {"4.50"}
    assert [row["name"] for call in (2, 3) for row in fn.table(call, "sale_lines")] == ["Coffee", "Coffee"]
    assert Block.objects.get(pk=lines.id).sources == [{"key": "sale_lines", "params": {}}]


def test_the_lines_of_a_notebook_opened_from_the_sales_searched_by_customer_are_those_of_the_sales_the_list_showed(
    function, ana, factory_data
):
    """«Ana» on the sales list finds Ana López's sale: its lines, never a «Banana split» sold to another, and a block
    that searches the lines for what was sold searches within those."""
    products()
    data = {"name": "Banana split", "sku": "BAN", "price": 500, "tax_category_key": "restaurant.drink"}
    run("inventory.product.create", data, system_context(A))
    lines = [{"product": "COF", "quantity": "1"}, {"product": "LUN", "quantity": "1"}]
    run("sale.sale.complete", {"idempotency_key": "for-ana-0001", "lines": lines, "payments": [{"method": "card"}],
                               "customer_name": "Ana López"})
    charge("for-another-0001", ("BAN", "1"))
    report = notebook(period="today", sources=[{"key": "sales", "params": {"search": "Ana"}}])
    fn = function(done(), done())
    ask(report, person_ctx(ana), key="sale_lines")
    ask(report, person_ctx(ana), key="sale_lines", params={"search": "Coffee"})
    assert [row["name"] for row in fn.table(0, "sale_lines")] == ["Coffee", "Lunch"]
    assert [row["name"] for row in fn.table(1, "sale_lines")] == ["Coffee"]


# Recalculating


def test_recalculating_runs_the_code_kept_with_the_reports_period_and_the_data_of_now(function, ana, marta):
    report = notebook(period="custom", period_from=dt.date(2026, 10, 1), period_to=dt.date(2026, 10, 31))
    block = Block.objects.create(
        report=report, position=1, request="Active customers", code="show.text(1)",
        sources=[{"key": "customers", "params": {"is_active": True}}], status="done", calculated_by=ana.person,
    )
    Customer.objects.create(name="Carmen")
    Customer.objects.create(name="Dormant", is_active=False)
    fn = function(done({"type": "text", "text": "One active customer."}))
    again = recalculate(block.pk, person_ctx(marta, role="hub_manager"))
    [(event, _tenant)] = fn.calls
    assert (event["code"], event["params"]["date_from"], event["params"]["date_to"]) == (
        "show.text(1)",
        "2026-10-01",
        "2026-10-31",
    )
    assert [row["name"] for row in fn.table()] == ["Carmen"]
    assert again.result.outputs[0].text == "One active customer."
    assert Block.objects.get(pk=block.pk).calculated_by == marta.person


def test_recalculating_needs_only_to_see_reports(function, make_user):
    Customer.objects.create(name="Ana García")
    report = notebook()
    block = Block.objects.create(report=report, position=1, request="Customers", code=CODE, sources=[{"key": "customers"}])
    function(done())
    viewer = ctx_for("hub_admin")
    viewer = type(viewer)(scope=viewer.scope, actor=viewer.actor, language="en",
                          permissions=frozenset({"reports.view", "customer.view"}))
    assert recalculate(block.pk, viewer).result.status == "done"


@pytest.mark.parametrize("outputs", SHOWS_NOTHING)
def test_recalculating_a_code_that_shows_nothing_fails_the_block_instead_of_leaving_it_blank(function, ana, outputs):
    """A block kept as calculated with nothing to show would open as its title over a hole: it fails, and says so."""
    _report, block = customers_block()
    function(shown(*outputs))
    again = recalculate(block.pk, person_ctx(ana))
    assert (again.result.status, again.result.error.reason, again.result.outputs) == ("failed", "code_error", [])
    assert again.result.error.message == "This block could not be calculated."
    assert Block.objects.get(pk=block.pk).traceback


# Two businesses


def test_a_block_in_another_business_reads_its_data_on_its_own_tenant(function, hub_b):
    Customer.objects.create(name="Of business A")
    fn = function(done())
    with use_hub(hub_b):
        Customer.objects.create(name="Of business B")
        report = notebook()
        ask(report, ctx_for(scope=B))
    [(_, tenant)] = fn.calls
    assert tenant == str(hub_b.pk)
    assert [row["name"] for row in fn.table()] == ["Of business B"]
