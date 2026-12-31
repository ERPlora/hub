"""What the tests of the Hub's assistant share: the person who asks, the tools a turn offers them, a turn as the browser
posts it and how the data of a card read back."""

import json

from live.assistant import tool_name
from live.context import OperationContext
from live.operations import get

from base.assistant import app_manual
from base.models import Membership
from base.permissions import access_for
from base.tenancy.tests.business import A

MANAGER = frozenset({"base.view_home", "demo.*"})
EMPLOYEE = frozenset({"base.view_home", "demo.view"})


def ctx(permissions=MANAGER, *, actor="ana", language="en", scope=A):
    return OperationContext(scope=scope, actor=actor, permissions=frozenset(permissions), language=language)


def owner_of_a(make_user, language: str = "es") -> OperationContext:
    """The owner of business A talking to the assistant in ``language``, with the permissions their role holds."""
    user = make_user("olga", host=A.key, role=Membership.Role.OWNER)
    return OperationContext(scope=A, actor=user, permissions=access_for(user, A), language=language)


def offered(ctx: OperationContext, *messages: dict) -> list[str]:
    """The tools a turn of the assistant offers ``ctx`` for the conversation ``messages``, by their tool names."""
    op = get("base.assistant.turn")
    plan = op(ctx, op.input(messages=list(messages))).model_dump(mode="json")
    return [tool["name"] for tool in plan["tools"]]


def ranked_in(plan: dict) -> list[str]:
    """The tools a turn's ``plan`` offers but the read of the manual that comes beside them."""
    return [tool["name"] for tool in plan["tools"] if tool["name"] != tool_name(app_manual.HELP)]


def told_in(message: dict) -> dict:
    """What a tool gave in its ``message``, without the manual of its app that may come beside it."""
    told = json.loads(message["content"])
    return {key: value for key, value in told.items() if key != app_manual.KEY}


def titled(fields: list[dict]) -> dict[str, bool]:
    return {field["name"]: field.get("titled", False) for field in fields}


def shown(fields: list[dict]) -> list[tuple]:
    return [(field["name"], field["kind"], field["value"]) for field in fields]


def asked(*calls: dict) -> dict:
    """The model's message that asked for ``calls``, as the browser keeps it."""
    tool_calls = [
        {"id": c["call_id"], "type": "function", "function": {"name": c["name"], "arguments": c["arguments"]}}
        for c in calls
    ]
    return {"role": "assistant", "content": "", "tool_calls": tool_calls}


def turn(ctx: OperationContext, messages: list[dict], pending: list[dict], decision: dict | None = None) -> dict:
    """A turn as the person's browser posts it: the whole conversation, the calls that wait and the answer to a card."""
    op = get("base.assistant.turn")
    data = op.input.model_validate({"messages": messages, "pending": pending, "decision": decision})
    return op(ctx, data).model_dump(mode="json")


def said_yes(ctx: OperationContext, messages: list[dict], drawn: dict) -> dict:
    """The turn after the person's yes to the card of ``drawn``, with its word typed when it asks for one."""
    [call, *_] = drawn["pending"]
    typed = drawn["confirm"]["confirm_word"] or ""
    decision = {"call_id": call["call_id"], "accepted": True, "typed": typed}
    return turn(ctx, messages, drawn["pending"], decision=decision)
