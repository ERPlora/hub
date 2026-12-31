"""The «Ask the assistant» steps (FLOW-F37 to F39): the worker gives a run's step to the agent (``apps.agent.turn``) as a
task of what it was offered (``agent_task``), runs what it asks for, and with «Ask me first» a change waits for a
person's yes."""

import dataclasses
import datetime as dt
import json
import re
import uuid

from django.utils import timezone, translation
from live import assistant as shared
from live.context import OperationContext, Scope, system_context
from live.errors import OperationError
from live.operations import Operation, get, operation

from apps.agent import acting, tools as agent_tools, turn as agent
from apps.agent.gateway import Call, Failed, Said
from apps.agent.task import Conversation, Task
from apps.flow import document, recipes
from apps.flow.models import Flow, FlowRun, Question
from apps.flow.queries.earlier_proposals import already_waits
from apps.flow.queries.pinned import pinned_values
from apps.flow.queries.questions import ASSISTANT_WANTS
from apps.flow.queries.reads import SYSTEM, TURN
from apps.flow.queries.reasons import ASSISTANT_GONE_KEY
from apps.flow.schemas.assistant_steps import AssistantRoundIn, AssistantRoundOut, ClaimAssistantOut, RecordAssistantIn
from apps.flow.schemas.fields import DueOut
from apps.flow.schemas.runs import RunRefIn
from base import assistant as hub_assistant
from base.agent_plan import agent_plan

from . import agent_task, assistant_waiting
from .engine import (
    StepFailed,
    _back_to_assistant,
    _call_failed,
    _end_turn,
    _fail,
    _finish,
    _go_on,
    _log,
    _own,
    _park_on_question,
    _step_context,
)
from .writes import CALL_LEASE_MINUTES

#: What the assistant hears of a call of its answer that was not made: one change waits for a person at a time.
NOT_MADE = shared.error_content("not_made", "Not made: ask for one change at a time.")
#: What it hears of a change that an earlier message of the conversation already left waiting for a person's yes.
ALREADY_WAITING = shared.error_content(
    "flow.already_waiting", "Not asked for again: that same change already waits for a yes. Answer what the new message asks."
)
#: What the assistant hears of a call whose fixed datum is empty in this run: it is not made (nothing half done).
PINNED_EMPTY_CODE = "flow.pinned_empty"
PINNED_EMPTY_TOLD = "Not made: %(fields)s, fixed by this step, is empty in this run, so this operation cannot be used now."
#: The Markdown the step's model may write, that nothing paints where what it says goes (the next steps, a question's
#: details; the history paints it): a heading's hashes, a quotation's marks and bold, italic and strikethrough. A list or
#: a table reads as written.
_HEADING = re.compile(r"^#{1,6}[ \t]+(.+?)[ \t#]*$", re.MULTILINE)
_QUOTE = re.compile(r"^>[ \t]?", re.MULTILINE)
_EMPHASIS = re.compile(r"(?<![\w*~])(\*\*|__|~~|\*|_)(?=\S)(.+?)(?<=\S)\1(?![\w*~])")


def _plain(text: str) -> str:
    """``text`` without the marks of its Markdown (``_HEADING``, ``_QUOTE``, ``_EMPHASIS``), one inside another too."""
    text = _HEADING.sub(r"\1", _QUOTE.sub("", text))
    while (unmarked := _EMPHASIS.sub(r"\2", text)) != text:
        text = unmarked
    return text


def _pinned(run: FlowRun, step: dict, op: Operation) -> tuple[dict, list[str]]:
    """``(values, empty)``: the data the step fixes for ``op``, filled in with the run's data as its prompt is, and
    the names of those empty now (a path not found, a text with nothing in it)."""
    return pinned_values(run, step, op.name)


def _with_pinned(op: Operation, arguments: str, values: dict) -> str:
    """The model's ``arguments`` (a JSON object) as ``op`` takes them (a list it wrote as text, as that list), with the
    step's fixed data put in over whatever it sent for them."""
    arguments = hub_assistant.arguments.taken(op, arguments)
    return json.dumps({**json.loads(arguments), **values}, ensure_ascii=False) if values else arguments


def _step_of(ctx: OperationContext, run: FlowRun, flow: Flow) -> dict:
    """The step ``run`` is on, as its automation was when it started, with the data its app fixes today (FLOW-F36):
    also a run started before its app fixed them."""
    return recipes.fixed_data(flow, run.definition["steps"])[run.step_index]


def _assistant_run(ctx: OperationContext, run_id: uuid.UUID) -> tuple[FlowRun | None, dict]:
    """The run whose «Ask the assistant» step is thinking, locked, and that step; ``None`` for any other."""
    run = FlowRun.objects.select_for_update(of=("self",)).select_related("flow").filter(pk=run_id).first()
    if run is None or run.status != FlowRun.Status.CALLING:
        return None, {}
    step = _step_of(ctx, run, run.flow)
    return (run, step) if step["kind"] == "assistant" else (None, {})


def dispatch_assistant(scope: Scope, run_id: uuid.UUID) -> None:
    """Gives the agent a run's step, with no transaction and no lock around a turn: ``flow.run.claim_assistant`` → a turn
    → ``flow.run.assistant_round`` (its reads and changes, in a transaction of their own) → … →
    ``flow.run.record_assistant``. A step another process holds, or that ended meanwhile, is left alone."""
    system = system_context(scope)
    claimed = get("flow.run.claim_assistant")(system, RunRefIn(id=run_id))
    if not claimed.claimed:
        return

    def work(_before: Conversation, said: Said) -> Conversation | None:
        calls = [{"call_id": call.id, "name": call.name, "arguments": call.arguments} for call in said.calls]
        went = get("flow.run.assistant_round")(
            system, AssistantRoundIn(id=run_id, text=said.text, calls=calls, continuation=said.continuation)
        )
        return Conversation(went.messages, went.continuation) if went.go_on else None

    try:
        answer = agent.run(scope, Task(**claimed.task), Conversation(claimed.messages, claimed.continuation), work=work)
    except Failed as failed:
        get("flow.run.record_assistant")(system, RecordAssistantIn(id=run_id, failure=failed.code))
        return
    if answer is not None:
        get("flow.run.record_assistant")(system, RecordAssistantIn(id=run_id, text=answer.text, also=answer.also))


def _due_calling_run(data: RunRefIn, now: dt.datetime) -> FlowRun | None:
    return (
        FlowRun.objects.select_for_update(skip_locked=True, of=("self",))
        .select_related("flow")
        .filter(pk=data.id, status=FlowRun.Status.CALLING, resume_at__lte=now)
        .first()
    )


@operation(
    "flow.run.claim_assistant",
    kind="command",
    permission=SYSTEM,
    input=RunRefIn,
    output=ClaimAssistantOut,
    ai={
        "description": "System only: takes a run's «Ask the assistant» step to ask it (nobody else holds it), with "
        "its task filled in, the tools it may use and its conversation so far, for CALL_LEASE_MINUTES.",
        "risk": "normal",
    },
)
def claim_assistant(ctx: OperationContext, data: RunRefIn) -> dict:
    now = timezone.now()
    run = _due_calling_run(data, now)
    if run is None:
        return {"claimed": False}
    flow = run.flow
    step = _step_of(ctx, run, flow)
    if step["kind"] != "assistant":
        return {"claimed": False}
    with translation.override(flow.language):
        if flow.deleted_at is not None:
            _finish(ctx, run, FlowRun.Status.CANCELLED, now, _own("flow.deleted"))
            return {"claimed": False}
        turn = run.outputs.get(TURN) or {
            "messages": [{"role": "user", "content": document.fill(step["prompt"], {"input": run.input, "steps": run.outputs})}],
            "rounds": 0,
            "continuation": None,
        }
        try:
            task = agent_task.of(ctx, run, step)
        except OperationError as refused:  # this image has no catalogue of operations
            _call_failed(ctx, run, flow, step, _own("flow.assistant_unavailable", technical=refused.code), now)
            return {"claimed": False}
    run.outputs = {**run.outputs, TURN: turn}
    run.resume_at = now + dt.timedelta(minutes=CALL_LEASE_MINUTES)
    run.save(update_fields=["outputs", "resume_at"])
    return {
        "claimed": True,
        "messages": turn["messages"],
        "task": dataclasses.asdict(task),
        "continuation": turn["continuation"],
    }


def _propose(run: FlowRun, step: dict, op: Operation, said: str, now: dt.datetime) -> Question:
    """«Ask me first»: the change the run holds in its turn (its ``proposal``) waits in «Waiting for your answer» with
    what the assistant said; its title, its action and what it would send are said there for whoever reads it, as they
    read it (``queries.questions.question_row``). A yes makes it (``answer_question``), a no or silence cancels the run,
    as a question that stops on a no. One change waits at a time: the calls of the same answer behind it (the
    proposal's ``later``) are not made, and the assistant hears so with the change's result. Each change it asks for is
    a question of its own (``<step>:<n>``), so a late yes to one never approves the next."""
    question = Question.objects.create(
        run=run,
        flow=run.flow,
        step_id=f"{step['id']}:{Question.objects.filter(run=run).count() + 1}",
        title=(str(ASSISTANT_WANTS) % {"app": hub_assistant.cards.app_name(op)})[:300],
        details=_plain(said)[:2000],
        role="",
        on_no="stop",
        on_timeout="no",
        expires_at=now + dt.timedelta(hours=72),
        created_at=now,
    )
    _log(run, step, "assistant_proposed", now, operation=op.name, until=question.expires_at.isoformat())
    return question


def _asks_first(step: dict, op: Operation) -> bool:
    return op.kind == "command" and step.get("mode", "ask") == "ask"


@dataclasses.dataclass(frozen=True)
class _Asking:
    """The step of a run the assistant works on, at ``now``."""

    ctx: OperationContext
    run: FlowRun
    step: dict
    task: Task
    now: dt.datetime

    def log(self, op: Operation, **more) -> None:
        _log(self.run, self.step, "assistant_used", self.now, operation=op.name, **more)


@dataclasses.dataclass(frozen=True)
class _Change:
    """A change the assistant asks for that waits for a person's yes, and the notice to wait it wrote beside it."""

    op: Operation
    arguments: str
    meanwhile: str


def _asking(ctx: OperationContext, run: FlowRun, step: dict, now: dt.datetime) -> _Asking:
    return _Asking(ctx, run, step, agent_task.of(ctx, run, step), now)


def _heard(at: _Asking, call: Call) -> str | _Change:
    """What the assistant hears of ``call``, made for the automation, or the change that waits for a yes."""
    try:
        if call.name == agent_tools.DESCRIBE:
            return agent_tools.described(at.ctx.scope, at.task, call)
        asked = agent_tools.asked_for(at.task, call)
    except agent_tools.NotDone as refused:
        return refused.content
    op = get(asked.name)
    own, meanwhile = assistant_waiting.taken(at.step, op, asked.arguments)
    arguments, told_empty = _ready(at, op, own)
    if arguments is None:
        return told_empty
    if not _asks_first(at.step, op):
        return _used(at, op, arguments)
    if already_waits(_step_context(at.ctx, at.run, at.run.flow, op), at.run, op, arguments):
        at.log(op, ok=False)
        return ALREADY_WAITING
    return _Change(op, arguments, meanwhile)


def _ready(at: _Asking, op: Operation, arguments: str) -> tuple[str | None, str]:
    """``(arguments with what the step fixes for op, "")``, or ``(None, what the assistant hears)`` when one of those data
    is empty in this run: then ``op`` is not used."""
    fixed, empty = _pinned(at.run, at.step, op)
    if not empty:
        return _with_pinned(op, arguments, fixed), ""
    _log(at.run, at.step, "assistant_pinned_empty", at.now, operation=op.name, fields=empty)
    told = PINNED_EMPTY_TOLD % {"fields": ", ".join(f"«{name}»" for name in empty)}
    return None, shared.error_content(PINNED_EMPTY_CODE, told)


def _used(at: _Asking, op: Operation, arguments: str) -> str:
    """``op`` run by the agent for the automation, and what the assistant hears of it."""
    outcome = acting.run(at.ctx.scope, at.task, op.name, arguments)
    at.log(op, ok=outcome.outcome == "ok")
    return outcome.content


@operation(
    "flow.run.assistant_round",
    kind="command",
    permission=SYSTEM,
    input=AssistantRoundIn,
    output=AssistantRoundOut,
    ai={
        "description": "System only: runs the reads and actions the assistant asked for in a run's step, as the "
        "automation and only those it was offered; with «Ask me first» a change waits for a person's yes instead.",
        "risk": "normal",
    },
)
def assistant_round(ctx: OperationContext, data: AssistantRoundIn) -> dict:
    now = timezone.now()
    run, step = _assistant_run(ctx, data.id)
    turn = run.outputs.get(TURN) if run is not None else None
    if run is None or turn is None:
        return {"go_on": False}
    calls = [Call(call.call_id, call.name, call.arguments) for call in data.calls]
    said = Said(data.text, tuple(calls), data.continuation)
    before = Conversation(turn["messages"])
    results: list[tuple[str, str]] = []
    with translation.override(run.flow.language):
        at = _asking(ctx, run, step, now)
        for call in calls:
            heard = _heard(at, call)
            if isinstance(heard, _Change):
                proposal = {"call_id": call.id, "operation": heard.op.name, "arguments": heard.arguments}
                proposal["later"] = [behind.id for behind in calls[len(results) + 1 :]]
                messages = agent.with_results(before, said, results).messages
                _wait_for_the_yes(at, heard, {**turn, "messages": messages, "continuation": data.continuation, "proposal": proposal}, data.text)
                return {"go_on": False}
            results.append((call.id, heard))
        rounds = turn["rounds"] + 1
        if _out_of_rounds(ctx, run, run.flow, step, rounds, now):
            return {"go_on": False}
    messages = agent.with_results(before, said, results).messages
    run.outputs = {**run.outputs, TURN: {**turn, "messages": messages, "rounds": rounds, "continuation": data.continuation}}
    run.resume_at = now + dt.timedelta(minutes=CALL_LEASE_MINUTES)
    run.save()
    return {"go_on": True, "messages": messages, "continuation": data.continuation}


def _wait_for_the_yes(at: _Asking, change: _Change, turn: dict, said: str) -> None:
    """Keeps the step's conversation (``turn``), with the change it holds, and parks the run on its question; whoever
    waits for it is told."""
    at.run.outputs = {**at.run.outputs, TURN: turn}
    question = _propose(at.run, at.step, change.op, said, at.now)
    assistant_waiting.tell(at.ctx, at.run, at.step, _plain(change.meanwhile), at.now)
    _park_on_question(at.ctx, at.run, at.run.flow, question)


#: Why the agent gave no answer (its code or erplora.com's) → our code (and the name of its reason).
_FAILURES = {
    "app_inactive": "flow.agent_off",
    "agent.not_in_plan": "flow.agent_not_in_plan",
    "agent.not_included": "flow.agent_not_in_plan",
    "agent.not_assigned": "flow.agent_not_assigned",
    "agent.quota_exceeded": "flow.agent_quota_exceeded",
    "agent.unreachable": "flow.assistant_unreachable",
    "agent.provider_unavailable": "flow.assistant_unavailable",
    "agent.internal_error": "flow.assistant_unavailable",
    "agent.unavailable": "flow.assistant_unavailable",
    "agent.no_model": "flow.assistant_unavailable",
    "agent.no_answer": "flow.assistant_unavailable",
    "rate_limited": "flow.assistant_unavailable",
}


def _why(scope: Scope, failure: str) -> StepFailed:
    """The step's failure for the agent's ``failure``: a demo, which has no plan to upgrade, hears a reason of its own."""
    code = _FAILURES.get(failure, "flow.assistant_refused")
    demo = code == "flow.agent_not_in_plan" and agent_plan(scope).missing == "demo"
    return _own(code, "flow.agent_not_in_demos" if demo else "", technical=failure)


@operation(
    "flow.run.record_assistant",
    kind="command",
    permission=SYSTEM,
    input=RecordAssistantIn,
    output=DueOut,
    ai={
        "description": "System only: records what the assistant answered in a run's step, for the steps after it, "
        "and goes on (or stops the run with why it did not answer); an answer for a run no longer thinking changes nothing.",
        "risk": "normal",
    },
)
def record_assistant(ctx: OperationContext, data: RecordAssistantIn) -> dict:
    now = timezone.now()
    run, step = _assistant_run(ctx, data.id)
    if run is None:
        return {"count": 0}
    flow = run.flow
    answered = (run.outputs.get(TURN) or {}).get("answered") or {}
    _end_turn(run)
    with translation.override(flow.language):
        if data.failure:
            _call_failed(ctx, run, flow, step, _why(ctx.scope, data.failure), now, answered)
            return {"count": 1}
        run.outputs = {**run.outputs, step["id"]: {"text": _plain(data.text), **data.also, **answered}}
        _log(run, step, "assistant_answered", now, text=data.text[:2000])
        run.step_index += 1
        _go_on(ctx, run, flow, now)
    return {"count": 1}


def _out_of_rounds(ctx: OperationContext, run: FlowRun, flow: Flow, step: dict, rounds: int, now: dt.datetime) -> bool:  # noqa: PLR0913, PLR0917
    """Stops the step when the assistant spent its turns (``max_rounds``) and says so; ``True`` when it did."""
    if rounds < int(step.get("max_rounds", 6)):
        return False
    answered = (run.outputs.get(TURN) or {}).get("answered") or {}
    _end_turn(run)
    failure = _own("flow.assistant_too_many_rounds", n=rounds)
    _call_failed(ctx, run, flow, step, failure, now, answered)
    return True


def _make_proposal(ctx: OperationContext, run: FlowRun, flow: Flow, answered: dict, now: dt.datetime) -> None:
    """A yes to the assistant's change: it is made now, by its own operation, as the automation (what it was granted
    now, not when it was proposed), and the step goes back to the assistant with what happened — the change's result
    (or its refusal) and, for the calls of that answer behind it, that they were not made —, so it can say it or ask
    for the next change. The run goes on with what it answers then (``record_assistant``); a change no longer
    granted stops the step."""
    step = _step_of(ctx, run, flow)
    turn = run.outputs.get(TURN) or {}
    proposal = turn.get("proposal") or {}
    name = str(proposal.get("operation") or "")
    op = agent_task.offered(ctx, flow, step).get(name)
    if op is None:
        _end_turn(run)
        if _fail(ctx, run, step, _own("flow.not_allowed", ASSISTANT_GONE_KEY, operation=name), now, answered):
            _go_on(ctx, run, flow, now)
        return
    # What the step fixes goes in again: a change proposed before its app fixed that datum is never made as the
    # assistant chose it (FLOW-F36), and one whose fixed datum is empty now is not made.
    at = _asking(ctx, run, step, now)
    arguments, content = _ready(at, op, str(proposal.get("arguments") or "{}"))
    if arguments is not None:
        content = _used(at, op, arguments)
    told = [{"role": "tool", "tool_call_id": proposal["call_id"], "content": content}]
    told += [{"role": "tool", "tool_call_id": call_id, "content": NOT_MADE} for call_id in proposal.get("later") or []]
    rounds = turn["rounds"] + 1
    run.outputs = {
        **run.outputs,
        TURN: {
            **{key: value for key, value in turn.items() if key != "proposal"},
            "messages": [*turn["messages"], *told],
            "rounds": rounds,
            "answered": answered,
        },
    }
    if not _out_of_rounds(ctx, run, flow, step, rounds, now):
        _back_to_assistant(ctx, run, flow, step, now)
