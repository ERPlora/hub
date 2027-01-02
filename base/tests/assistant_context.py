"""What the tests of the Hub's assistant share: the person who asks, the tools a turn offers them, a turn as the browser
posts it and how the data of a card read back."""



from live.context import OperationContext

from base.models import Membership
from base.permissions import access_for
from base.tenancy.tests.business import A
from base import cards

MANAGER = frozenset({"base.view_home", "demo.*"})
EMPLOYEE = frozenset({"base.view_home", "demo.view"})


def ctx(permissions=MANAGER, *, actor="ana", language="en", scope=A):
    return OperationContext(scope=scope, actor=actor, permissions=frozenset(permissions), language=language)


def owner_of_a(make_user, language: str = "es") -> OperationContext:
    """The owner of business A talking to the assistant in ``language``, with the permissions their role holds."""
    user = make_user("olga", host=A.key, role=Membership.Role.OWNER)
    return OperationContext(scope=A, actor=user, permissions=access_for(user, A), language=language)


def before_its_card(ctx: OperationContext, op, arguments: dict):
    """What the assistant reads before it shows the card of the write ``op`` with ``arguments``, run as ``ctx``'s person:
    the refusal of its check (``base.operation.check``), which is the write's outcome; else what a dangerous write will
    do (``base.operation.preview``), ``(None, None)`` when its app declares no preview."""
    refused = cards.checked(ctx, op, arguments)
    return (refused, None) if refused is not None else cards.will_do(ctx, op, arguments)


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


