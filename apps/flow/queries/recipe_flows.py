"""The ready-made automations the apps bring (``flow.recipe.list``, FLOW-F33 to F36), and the one this
business built from each."""

from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation

from apps.flow import document, recipes
from apps.flow.models import Flow
from apps.flow.phrasing import action_words, current
from apps.flow.schemas.flows import FlowOut
from apps.flow.schemas.recipe_flows import BuiltRecipeIn, RecipeCardOut, RecipeListIn, RecipeListOut, RecipeRefIn

from .flows import flow_row, live_flows
from .reads import VIEW

RECIPE_NOT_ON = _("This business has not turned that automation on: there is nothing to change.")


def recipe_flow(ref: str, *, lock: bool = False) -> Flow | None:
    """The automation (not deleted) this business built from the recipe ``ref``, if any."""
    found = live_flows().filter(recipe=ref)
    return (found.select_for_update() if lock else found).first()


def built_flow(ref: str, *, lock: bool = False) -> Flow:
    """The automation this business built from the recipe ``ref``; ``NotFound`` when it never turned it on."""
    flow = recipe_flow(ref, lock=lock)
    if flow is None:
        raise NotFound(str(RECIPE_NOT_ON), code="flow.recipe_not_on")
    return flow


@operation(
    "flow.recipe.list",
    kind="query",
    permission=VIEW,
    input=RecipeListIn,
    output=RecipeListOut,
    ai={
        "asks": {
            "en": (
                "which ready-made automations can I turn on?",
                "show me the recipes the apps bring",
            ),
            "es": (
                "¿qué recetas de automatización traen mis apps?",
                "enséñame las automatizaciones listas para usar",
            ),
        },
        "description": "The ready-made automations the active apps bring («fill the gap when a customer cancels»), "
        "with what each one does, the permissions it asks for and why, and, when it was turned on here, its "
        "automation, whether it is on, whether its app brings a newer version and what a repair would add; "
        "and the ones this business cannot use, with why. When one does what was asked, turn it on with "
        "`flow.recipe.enable`, never a copy of it with `flow.flow.create` or `flow.draft.propose`. Whether one built "
        "here lacks what its app brings today is its `installed`, never a guess: `flow.recipe.repair` adds what a "
        "repair would add and `flow.recipe.restore` gives it its app's version back."
    },
)
def list_recipes(ctx: OperationContext, data: RecipeListIn) -> dict:
    """Lists the ready-made automations the active apps bring, with what each does, the permissions it asks for and
    why, and the automation built here from it, if any. Also the ones this business cannot use and why; offset reads
    on where a cut list stopped."""
    offered, set_aside = recipes.shelf(ctx.scope)
    mine = {flow.recipe: flow for flow in live_flows().exclude(recipe="")}
    rows = []
    with translation.override(ctx.language):
        for recipe in offered[data.offset :]:
            built = recipes.build(recipe, ctx.language)
            reasons = recipes.reasons(recipe, ctx.language)
            flow = mine.get(recipe.ref)
            required = document.required_grants(flow.steps) if flow else []
            rows.append(
                {
                    "ref": recipe.ref,
                    "app": recipe.app.label,
                    "app_name": str(recipe.app.verbose_name),
                    "icon": recipe.app.icon,
                    "id": recipe.id,
                    **recipes.words(recipe, ctx.language),
                    "trigger": built["trigger"],
                    "steps": built["steps"],
                    "grants": [{"operation": name, "reason": reasons[name]} for name in recipes.grants(recipe)],
                    "installed": (
                        {
                            "flow_id": flow.id,
                            "name": flow.name,
                            "enabled": flow.enabled,
                            "outdated": flow.recipe_digest != recipes.digest(recipe),
                            "missing_grants": [name for name in required if name not in flow.grants],
                            "repair": recipes.missing_clauses(recipe, flow),
                        }
                        if flow
                        else None
                    ),
                }
            )
        aside = [
            {
                "ref": item.ref,
                "app": item.app.label,
                "app_name": str(item.app.verbose_name),
                "name": recipes.words(item, ctx.language)["name"],
                "code": item.code,
                "message": item.message,
                "apps": list(item.apps),
            }
            for item in set_aside
        ]
    return {"recipes": rows, "set_aside": aside}


@operation(
    "flow.recipe.get",
    kind="query",
    permission=VIEW,
    input=RecipeRefIn,
    output=RecipeCardOut,
    ai=INTERNAL,
)
def recipe_card(ctx: OperationContext, data: RecipeRefIn) -> dict:
    """A ready-made automation by its name, what it does and each permission it asks for with why, as its card on the
    screen says them: what the assistant's card shows of it; no route and no assistant tool."""
    recipe = recipes.find(ctx.scope, data.recipe)
    reasons = recipes.reasons(recipe, ctx.language)
    said = recipes.words(recipe, ctx.language)
    with translation.override(ctx.language):
        words = current()
        grants = [f"{action_words(name, words)} — {reasons[name].removesuffix('.')}" for name in recipes.grants(recipe)]
    return {"name": said["name"], "summary": said["summary"], "grants": grants}


@operation(
    "flow.recipe.automation",
    kind="query",
    permission=VIEW,
    input=BuiltRecipeIn,
    output=FlowOut,
    ai=INTERNAL,
)
def recipe_automation(ctx: OperationContext, data: BuiltRecipeIn) -> dict:
    """The automation this business built from a ready-made one, as the list names it: the one turning it off,
    restoring it and repairing it act on, and what the assistant's card names; no route and no assistant tool."""
    return flow_row(built_flow(data.recipe))
