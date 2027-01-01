"""What the assistant of the browser is told of the person's role (BASE-F100): whom it serves, the writes of the apps on
that their role does not let them run, with who can, and where it shows them only their own.

Its index lists every operation of the apps on, whatever the person may do. The writes no approval lifts for them are
named apart, so the model says their role does not let them, as the screen does, instead of asking to confirm a card
the API refuses; a write a manager may approve stays theirs, as its button is. And the reads of a model whose rows belong
to someone (``Owned``) answer only their own rows without saying so, which the model took for the whole business's.
"""

import importlib
from collections import defaultdict
from pathlib import Path

from django.utils import translation
from live.context import OperationContext
from live.meta import all_live_app_configs
from live.operations import Hidden, Operation, operation, registry

from base import approvals
from base.apps_on import active_apps
from base.assistant.who_can import who_can
from base.models import Membership
from base.permissions import VIEW_HOME, permissions_of_role, refused_outright, role_held, role_label
from base.schemas.operations import OperationReachIn, OperationReachOut
from base.sensitive import VIEW_BUSINESS_TOTALS
from base.usable_operations import offered_to_a_model

from .ownership import Owned

DENIED = (
    "Their role does not let them run these writes, and no approval lifts it: when they ask for one, write nothing and "
    "show no card, nor do something else in its place. Say in one sentence that their role does not let them and who "
    "can, as its line says; offer another way only as a question."
)
ONLY_THEIRS_START = "Their role shows them only their own records in the apps "
ONLY_THEIRS_RULE = "asked about another person's, say you can only see theirs, never that the other has none."
FIGURES = (
    "What their reads add up is theirs alone: asked for the business's figures (what it sold, invoiced or took in), say "
    "their role does not let them see the business's figures, never give theirs as the business's."
)


@operation(
    "base.operation.reach",
    kind="query",
    permission=VIEW_HOME,
    input=OperationReachIn,
    output=OperationReachOut,
    ai=Hidden(reason="system"),
)
def operation_reach(ctx: OperationContext, data: OperationReachIn) -> dict:
    """What the role of the person who asks does not let them run: the writes of the apps on they may not do, with who
    of the business can, in a sentence and by name."""
    return reach(ctx)


def reach(ctx: OperationContext) -> dict:
    """``told``, the lines on whom the assistant serves and the writes their role says no to, by who can; ``denied``,
    those writes. Nothing for a caller that is no person of the business."""
    held = role_held(ctx.actor, ctx.scope)
    if held is None:
        return {"told": "", "denied": []}
    with translation.override(ctx.language):
        name = role_label(held)
    denied = _denied(ctx)
    lines = [f"You talk to the «{name}» of this business."]
    if denied:
        by_who: dict[str, list[str]] = defaultdict(list)
        for op in denied:
            by_who[who_can(held.invitation, op.permission, ctx.language)].append(op.name)
        lines += [DENIED, *(f"- {who} can: {_grouped(names)}" for who, names in by_who.items())]
    return {"told": "\n".join(lines + _theirs_alone(ctx)), "denied": [op.name for op in denied]}


def _theirs_alone(ctx: OperationContext) -> list[str]:
    """The lines on the apps on whose records ``ctx``'s person sees only theirs, and on their figures when what they
    read adds up only theirs (``Owned.counted``)."""
    declared = _declared(active_apps(ctx.scope))
    if not declared:
        return []
    own = sorted(label for label, owned in declared.items() if not all(one.sees_all(ctx) for one in owned))
    lines = [f"{ONLY_THEIRS_START}{', '.join(own)}: {ONLY_THEIRS_RULE}"] if own else []
    return lines + ([] if ctx.has(VIEW_BUSINESS_TOTALS) else [FIGURES])


def _declared(on: frozenset[str]) -> dict[str, list[Owned]]:
    """The ``Owned`` declarations of each app of ``on`` that has them (``apps/<app>/queries/ownership.py``)."""
    declared: dict[str, list[Owned]] = {}
    for config in all_live_app_configs():
        if config.label not in on or not (Path(config.path) / "queries" / "ownership.py").is_file():
            continue
        found = vars(importlib.import_module(f"{config.name}.queries.ownership")).values()
        owned = [one for one in found if isinstance(one, Owned)]
        if owned:
            declared[config.label] = owned
    return declared


def _grouped(names: list[str]) -> str:
    """``names`` by entity, as the index groups them: ``sale.sale(refund, void); sale.department(create)``."""
    entities: dict[str, list[str]] = defaultdict(list)
    for name in names:
        entity, action = name.rsplit(".", 1)
        entities[entity].append(action)
    return "; ".join(f"{entity}({', '.join(actions)})" for entity, actions in entities.items())


def _denied(ctx: OperationContext) -> list[Operation]:
    """The writes of the apps on that a model is offered, by name, that ``ctx``'s person may not run
    and no manager may approve for them; not the ones of the platform's own, whose permission no person holds."""
    on = active_apps(ctx.scope)
    a_person_may = permissions_of_role(Membership.Role.OWNER)
    refused = refused_outright(ctx.actor, ctx.scope, approvals.approvable_permissions(all_live_app_configs()))
    return [
        op
        for _, op in sorted(registry.items())
        if op.kind == "command"
        and offered_to_a_model(op)
        and op.app_label in on
        and op.permission in a_person_may
        and not ctx.has(op.permission)
        and (approvals.label_of(op) is None or op.permission in refused)
    ]
