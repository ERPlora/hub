"""What an app on needs and is off, turned on in a business (``base.app.close_requires``): brought along, not chosen,
as turning that app on would have brought it. ``manage.py close_requires`` runs it in each business after a deploy
that changes what an app requires."""

from collections.abc import Iterable, Mapping
from functools import partial

from live.context import OperationContext
from live.operations import INTERNAL, operation
from live.operations import on_commit as after_commit
from live.outbox import record_event

from base import activation, entitlement, events
from base.activation import OFF, ON, Activation, Graph
from base.queries.apps import AppVetoed
from base.registry import internal_only
from base.schemas.apps import CloseRequiresIn, CloseRequiresOut
from base.services.apps import _business_hub, _locked_states, _ring, _tables_first, _write_states, apps_created
from base.services.blueprints import _load_what_waited
from base.services.photo import _sync_photo_blocks


def unmet(current: Mapping[str, Activation], graph: Graph) -> dict[str, Activation]:
    """What the modules wanted on need and is off, each on and not chosen, after what it needs itself."""
    wanted = [label for label, row in current.items() if row.wanted]
    missing = sorted(label for label in activation.needs(wanted, graph) if current[label].state == OFF)
    return {label: Activation(ON, False) for label in activation.in_requires_order(missing, graph)}


# Not an assistant tool: the platform's step after a deploy, no person.
@operation(
    "base.app.close_requires",
    kind="command",
    permission=None,
    input=CloseRequiresIn,
    output=CloseRequiresOut,
    ai=INTERNAL,
)
def app_close_requires(ctx: OperationContext, data: CloseRequiresIn) -> dict:
    """The apps the business's apps on need and has off, on and not chosen (``base.app.enabled`` each), or ``creating``
    while its database lacks their tables (the worker makes them); ``dry_run`` writes nothing. Refused as turning them
    on is: 402 for a paid one without its right, 409 ``base.app_vetoed`` for one that refuses to go on (``can_enable``).
    Only the platform runs it."""
    internal_only(ctx)
    graph = activation.module_graph()
    with activation.changing(ctx.scope.key):
        current = activation.states_of(ctx.scope)
        if not data.dry_run and unmet(current, graph):
            current = _locked_states(ctx)
        changes = unmet(current, graph)
        _refuse(ctx, changes)
        if data.dry_run or not changes:
            return _answer({label: current[label] for label in changes}, current, graph)
        return _answer(_bring(ctx, changes, current), current, graph)


def _refuse(ctx: OperationContext, labels: Iterable[str]) -> None:
    labels = list(labels)
    if not labels:
        return
    blocked = entitlement.blocked_apps(ctx.scope)
    for label in labels:
        if label in blocked:
            raise entitlement.refused(label, ctx.language)
    vetoed = activation.veto(labels, ctx=ctx, hook=activation.CAN_ENABLE)
    if vetoed is not None:
        raise AppVetoed(vetoed[1], app=vetoed[0])


def _bring(
    ctx: OperationContext, changes: dict[str, Activation], current: dict[str, Activation]
) -> dict[str, Activation]:
    """``changes`` written as turning an app on writes them, and told."""
    hub = _business_hub(ctx)
    changes = _tables_first(changes, current, apps_created(hub))
    _write_states(ctx.scope.key, changes)
    on_now = [label for label, row in changes.items() if row.on]
    if on_now and not hub.is_demo:
        _sync_photo_blocks(hub, on_now)
    if len(on_now) < len(changes):
        after_commit(partial(_ring, hub))
    for label, row in changes.items():
        told = events.APP_ENABLED if row.on else events.APP_ACTIVATION_REQUESTED
        record_event(ctx, told, {"app": label, "along": []})
    if on_now:
        _load_what_waited(ctx, on_now)
    return changes


def _answer(shown: Mapping[str, Activation], current: Mapping[str, Activation], graph: Graph) -> dict:
    return {
        "apps": [
            {"app": label, "state": row.state, "needed_by": activation.required_by(label, current, graph)}
            for label, row in shown.items()
        ]
    }
