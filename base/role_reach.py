"""What the assistant of the browser is told of the person's role (BASE-F100): whom it serves and the writes of the apps
on that their role does not let them run, with who can.

Its index lists every operation of the apps on, whatever the person may do. The writes no approval lifts for them are
named apart, so the model says their role does not let them, as the screen does, instead of asking to confirm a card
the API refuses; a write a manager may approve stays theirs, as its button is.
"""

from collections import defaultdict

from live.context import OperationContext
from live.meta import all_live_app_configs
from live.operations import Operation, registry

from base import approvals
from base.apps_on import active_apps
from base.assistant.tools import is_tool
from base.assistant.who_can import role_name, who_can
from base.models import Membership
from base.permissions import permissions_of_role, refused_outright, role_held

DENIED = (
    "Their role does not let them run these writes, and no approval lifts it: when they ask for one, write nothing and "
    "show no card, nor do something else in its place. Say in one sentence that their role does not let them and who "
    "can, as its line says; offer another way only as a question."
)


def reach(ctx: OperationContext) -> dict:
    """``told``, the lines on whom the assistant serves and the writes their role says no to, by who can; ``denied``,
    those writes. Nothing for a caller that is no person of the business."""
    held = role_held(ctx.actor, ctx.scope)
    if held is None:
        return {"told": "", "denied": []}
    name = f"«{held.own.name}»" if held.own is not None else role_name(held.invitation, ctx.language)
    denied = _denied(ctx)
    lines = [f"You talk to the {name} of this business."]
    if denied:
        by_who: dict[str, list[str]] = defaultdict(list)
        for op in denied:
            by_who[who_can(held.invitation, op.permission, ctx.language)].append(op.name)
        lines += [DENIED, *(f"- {who} can: {_grouped(names)}" for who, names in by_who.items())]
    return {"told": "\n".join(lines), "denied": [op.name for op in denied]}


def _grouped(names: list[str]) -> str:
    """``names`` by entity, as the index groups them: ``sale.sale(refund, void); sale.department(create)``."""
    entities: dict[str, list[str]] = defaultdict(list)
    for name in names:
        entity, action = name.rsplit(".", 1)
        entities[entity].append(action)
    return "; ".join(f"{entity}({', '.join(actions)})" for entity, actions in entities.items())


def _denied(ctx: OperationContext) -> list[Operation]:
    """The writes of the apps on that the assistant does (``tools.is_tool``), by name, that ``ctx``'s person may not run
    and no manager may approve for them; not the ones of the platform's own, whose permission no person holds."""
    on = active_apps(ctx.scope)
    a_person_may = permissions_of_role(Membership.Role.OWNER)
    refused = refused_outright(ctx.actor, ctx.scope, approvals.approvable_permissions(all_live_app_configs()))
    return [
        op
        for _, op in sorted(registry.items())
        if op.kind == "command"
        and is_tool(op)
        and op.app_label in on
        and op.permission in a_person_may
        and not ctx.has(op.permission)
        and (approvals.label_of(op) is None or op.permission in refused)
    ]
