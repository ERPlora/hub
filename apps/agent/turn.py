"""The agent at work on a task: it asks the model, does what the model asks for with its tools and asks again, until it
hands over its answer (``apps.agent.answer``).

It runs in a thread of the worker, after a COMMIT (:func:`after_commit`), with no transaction around it and no connection
held while the model thinks; the agent's tasks take at most ``AGENT_THREADS`` of those threads at once. Nothing of it is
kept between two tasks. The app that gives the task may do the model's calls itself (``work``), to keep the conversation
or to leave one of them for a person's yes: then the task goes on in another run, from the conversation it kept."""

from collections.abc import Callable, Hashable, Iterable
from functools import partial

from django.conf import settings
from live.context import Scope
from live.errors import OperationError

from apps.agent import acting, answer as answers, gateway, instructions, queries, tools
from apps.agent.answer import Answer
from apps.agent.gateway import Call, Failed, Said
from apps.agent.task import Conversation, Task
from base import outbound

#: The most times the model is asked in a run.
MAX_ROUNDS = 12

#: Does the calls of a turn: the conversation with their results, or ``None`` to leave the task there.
Work = Callable[[Conversation, Said], Conversation | None]


def after_commit(fn: Callable[..., None], *args: Hashable) -> None:
    """Run ``fn(*args)``, work of the agent, after the COMMIT of the running operation (``base.outbound``), in the
    agent's share of the threads."""
    outbound.after_commit(fn, *args, lane=outbound.Lane("agent", settings.AGENT_THREADS))


def run(scope: Scope, task: Task, conversation: Conversation, *, work: Work | None = None) -> Answer | None:
    """The answer of ``task``, or ``None`` when ``work`` left it; ``Failed`` when there is none, nothing asked when the
    agent does not work for that app."""
    try:
        acting.must_work_in(scope, task.app, task.language)
        told, level = instructions.of(scope, task), queries.level()
    except OperationError as refused:
        raise Failed(refused.code) from refused
    ask = partial(_asked, scope, told, level)
    offered = [*tools.offered(task), answers.tool(task.also)]
    work = work or partial(_worked, scope, task)
    for _round in range(MAX_ROUNDS):
        said = ask(conversation, offered)
        if all(call.name == answers.NAME for call in said.calls):
            return _handed_over(said, task) or _asked_again(ask, conversation, said, task)
        went_on = work(conversation, said)
        if went_on is None:
            return None
        conversation = went_on
    raise Failed("agent.too_many_rounds")


def with_results(conversation: Conversation, said: Said, results: Iterable[tuple[str, str]]) -> Conversation:
    """``conversation`` after the calls of ``said``: what the model said with them and, by the id of each, what it
    gave."""
    told = [{"role": "tool", "tool_call_id": call_id, "content": content} for call_id, content in results]
    return Conversation([*conversation.messages, _message(said.text, said.calls), *told], said.continuation)


def _asked(scope: Scope, told: str, level: str, conversation: Conversation, offered: list[dict]) -> Said:
    outbound.release()  # the model is waited for with no connection held
    return gateway.turn(
        scope.key,
        messages=conversation.messages,
        tools=offered,
        instructions=told,
        level=level,
        continuation=conversation.continuation,
    )


def _worked(scope: Scope, task: Task, conversation: Conversation, said: Said) -> Conversation:
    return with_results(conversation, said, [(call.id, tools.done(scope, task, call)) for call in said.calls])


def _handed_over(said: Said, task: Task) -> Answer | None:
    if not said.calls and not said.text:
        return Answer("", dict.fromkeys(task.also, ""))
    return answers.handed_over(said.calls, task.also)


def _asked_again(ask: Callable[..., Said], conversation: Conversation, said: Said, task: Task) -> Answer:
    """The answer the model gave in plain words, asked for once more with its tool alone: it is never used as it came."""
    before = [{"role": "assistant", "content": said.text}] if said.text else []
    asked = Conversation([*conversation.messages, *before, {"role": "user", "content": answers.AGAIN}])
    given = answers.handed_over(
        (call for call in ask(asked, [answers.tool(task.also)]).calls if call.name == answers.NAME), task.also
    )
    if given is None:
        raise Failed("agent.no_answer")
    return given


def _message(text: str, calls: Iterable[Call]) -> dict:
    asked = [{"id": call.id, "type": "function", "function": {"name": call.name, "arguments": call.arguments}} for call in calls]
    return {"role": "assistant", "content": text, "tool_calls": asked}
