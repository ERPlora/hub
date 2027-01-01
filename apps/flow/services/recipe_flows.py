"""The ready-made automations the apps bring (``flow.recipe.*``, FLOW-F33 to F36): turned on, turned off,
restored to the version their app brings today and repaired."""

import datetime as dt

from django.db import IntegrityError
from django.utils import timezone
from live.confirm import Confirm
from live.context import OperationContext
from live.errors import PermissionDenied
from live.operations import atomic, operation
from live.outbox import record_event

from apps.flow import events, recipes
from apps.flow.models import Flow
from apps.flow.queries.catalog import grantable_operations
from apps.flow.queries.flows import flow_row
from apps.flow.queries.reads import MANAGE
from apps.flow.queries.recipe_flows import built_flow, recipe_flow
from apps.flow.schemas.flows import CreateIn, FlowOut
from apps.flow.schemas.recipe_flows import BuiltRecipeIn, RecipeEnabledOut, RecipeRefIn
from base.acting_alone import yes_permission

from .flow_document import _apply_trigger, _next_fire
from .flows import _switch
from .writes import _actor, beyond_caller

def _recipe_grants(ctx: OperationContext, recipe: recipes.Recipe) -> list[str]:
    """The recipe's permissions, which whoever turns it on or restores it must hold themselves (FLOW-F12's
    rule: nobody allows what they may not do)."""
    wanted = recipes.grants(recipe)
    offered = grantable_operations(ctx.scope)  # an offered recipe asks only for what its steps may use (recipes.shelf)
    for name in wanted:
        if not ctx.has(yes_permission(offered[name])):
            raise PermissionDenied(beyond_caller(name))
    return wanted


def _apply_recipe(ctx: OperationContext, flow: Flow, recipe: recipes.Recipe, now: dt.datetime) -> bool:
    """Writes today's recipe on ``flow`` (its name in ``ctx``'s language, trigger, steps and fingerprint);
    whether its trigger or steps changed."""
    built = recipes.build(recipe, ctx.language)
    parsed = CreateIn.model_validate(built)
    before = (flow.trigger_kind, flow.trigger_event, flow.trigger_filter, flow.schedule, flow.run_at, flow.steps)
    flow.name = parsed.name
    _apply_trigger(flow, parsed.trigger)
    flow.steps = [step.model_dump(mode="json", exclude_none=True) for step in parsed.steps]
    flow.recipe_digest = recipes.digest(recipe)
    flow.next_fire_at = _next_fire(flow, now)
    flow.language = ctx.language
    flow.updated_by = _actor(ctx)
    return before != (flow.trigger_kind, flow.trigger_event, flow.trigger_filter, flow.schedule, flow.run_at, flow.steps)


@operation(
    "flow.recipe.enable",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=MANAGE,
    input=RecipeRefIn,
    output=RecipeEnabledOut,
    confirm=Confirm(
        risk="high",
        check="flow.recipe.get",
        preview={"operation": "flow.recipe.get", "fields": ["summary", "grants"]},
    ),
)
def enable_recipe(ctx: OperationContext, data: RecipeRefIn) -> dict:
    """Turns on a ready-made automation an app brings. The first time it is built and left on with exactly the
    permissions the recipe asks for; afterwards the one already built is switched on as the owner left it."""
    recipe = recipes.find(ctx.scope, data.recipe)
    wanted = _recipe_grants(ctx, recipe)
    now = timezone.now()
    flow = recipe_flow(recipe.ref, lock=True)
    if flow is None:
        flow = Flow(recipe=recipe.ref, grants=wanted, enabled=True, created_by=_actor(ctx))
        _apply_recipe(ctx, flow, recipe, now)
        try:
            with atomic():
                flow.save()
        except IntegrityError:
            # Turned on at the same time by someone else: theirs is the one (the unique recipe per business).
            flow = built_flow(recipe.ref, lock=True)
        else:
            for name in (events.FLOW_CREATED, events.FLOW_GRANTED, events.FLOW_ENABLED):
                record_event(ctx, name, {"id": str(flow.id)})
            return {"created": True, "flow": flow_row(flow)}
    if not flow.grants:
        # Left with no permission at all, it could do nothing: «on» means working, so it gets the recipe's.
        flow.grants = wanted
        flow.updated_by = _actor(ctx)
        flow.save(update_fields=["grants", "updated_by", "updated_at"])
        record_event(ctx, events.FLOW_GRANTED, {"id": str(flow.id)})
    _switch(ctx, flow, True)
    return {"created": False, "flow": flow_row(flow)}


@operation(
    "flow.recipe.disable",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=MANAGE,
    input=BuiltRecipeIn,
    output=FlowOut,
    confirm=Confirm(risk="high", check="flow.recipe.automation"),
)
def disable_recipe(ctx: OperationContext, data: BuiltRecipeIn) -> dict:
    """Turns off a ready-made automation built here from an app's recipe: it is paused, never deleted, and keeps its
    permissions and history. flow.recipe.enable turns it on again as it was."""
    flow = built_flow(data.recipe, lock=True)
    _switch(ctx, flow, False)
    return flow_row(flow)


@operation(
    "flow.recipe.restore",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=MANAGE,
    input=BuiltRecipeIn,
    output=FlowOut,
    confirm=Confirm(risk="high", check=("flow.recipe.get", "flow.recipe.automation")),
)
def restore_recipe(ctx: OperationContext, data: BuiltRecipeIn) -> dict:
    """Gives a ready-made automation back the version its app brings today: its name, trigger, steps and exactly the
    recipe's permissions replace the owner's changes. It stays on or paused and keeps its history; what the owner
    changed is lost."""
    recipe = recipes.find(ctx.scope, data.recipe)
    wanted = _recipe_grants(ctx, recipe)
    flow = built_flow(recipe.ref, lock=True)
    if _apply_recipe(ctx, flow, recipe, timezone.now()):
        flow.version += 1
    granted = flow.grants != wanted
    flow.grants = wanted
    flow.save()
    record_event(ctx, events.FLOW_UPDATED, {"id": str(flow.id), "version": flow.version})
    if granted:
        record_event(ctx, events.FLOW_GRANTED, {"id": str(flow.id)})
    return flow_row(flow)


@operation(
    "flow.recipe.repair",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=MANAGE,
    input=BuiltRecipeIn,
    output=FlowOut,
    confirm=Confirm(check=("flow.recipe.get", "flow.recipe.automation")),
)
def repair_recipe(ctx: OperationContext, data: BuiltRecipeIn) -> dict:
    """Repairs a ready-made automation built from an older version of its recipe with what its app added since. Only
    the conditions on when it starts and the data its app fixes in its AI steps are added; its name, permissions and
    switch stay, and with nothing to repair nothing changes."""
    recipe = recipes.find(ctx.scope, data.recipe)
    flow = built_flow(recipe.ref, lock=True)
    missing = recipes.missing_clauses(recipe, flow)
    steps = recipes.fixed_data(flow, flow.steps)
    if missing or steps != flow.steps:
        flow.trigger_filter = {**flow.trigger_filter, **missing}
        flow.steps = steps
        flow.version += 1
        flow.updated_by = _actor(ctx)
        flow.save(update_fields=["trigger_filter", "steps", "version", "updated_by", "updated_at"])
        record_event(ctx, events.FLOW_UPDATED, {"id": str(flow.id), "version": flow.version})
    return flow_row(flow)
