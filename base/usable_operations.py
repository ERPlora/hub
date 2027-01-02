"""Which operations a model is offered, and which of them the assistant of the browser may use for a person."""

from collections.abc import Callable

from live.context import OperationContext
from live.operations import Operation, registry
from live.screens import on_screen

from base import approvals
from base.apps_on import active_apps
from base.assistant.tools import NOT_FROM_CHAT


def offered_to_a_model(op: Operation) -> bool:
    """Whether ``op`` is something a person does on a screen that a model may do for them: a route or a live query serves
    it, a person may be given its permission, it says no reason to keep it out (``not_for_models=``) and it is not what
    is never done from the chat."""
    return op.not_for_models is None and op.name not in NOT_FROM_CHAT and op.opens_by_default


def usable_by(ctx: OperationContext) -> Callable[[str], bool]:
    """Whether an operation is one of the apps on that a screen uses and ``ctx``'s person may run, alone or with a
    manager's approval; never what is never done from the chat, which the person does on its screen."""
    on = active_apps(ctx.scope)

    def usable(name: str) -> bool:
        op = registry.get(name)
        if op is None or name in NOT_FROM_CHAT or op.app_label not in on or not on_screen(name):
            return False
        return ctx.has(op.permission) or approvals.asks_a_manager(ctx, op)

    return usable
