"""Schemas of the factory recipes (``flow.recipe.*``, FLOW-F33 to F36): the ready-made automations the
apps bring."""

from typing import Annotated, Any
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import StringConstraints

from apps.flow.schemas.fields import ActionName, In
from apps.flow.schemas.flows import FlowOut
from apps.flow.schemas.written import WrittenSteps, WrittenTrigger
from base.schemas.assistant import IN_OWN_WORDS, ReadOn, names

RecipeRef = Annotated[str, StringConstraints(pattern=r"^[a-z][a-z0-9_]{0,46}/[a-z][a-z0-9_]{0,47}$")]


class RecipeListIn(In):
    offset: ReadOn = Field(0, examples=[10])


D_RECIPE = (
    "The ready-made automation an app brings, as `<app>/<id>` («appointment/customer_cancelled»): `flow.recipe.list` "
    "gives them."
)


class RecipeRefIn(In):
    # The assistant's card names it as its card on the screen does, never by its ``<app>/<id>``.
    recipe: RecipeRef = Field(
        description=D_RECIPE,
        json_schema_extra=names("flow.recipe.get", by="recipe"),
        examples=["appointment/customer_cancelled"],
    )


class BuiltRecipeIn(In):
    # What acts on the automation built here from it: the assistant's card names that automation as the list does, as
    # the owner may have renamed it.
    recipe: RecipeRef = Field(
        description=D_RECIPE,
        json_schema_extra=names("flow.recipe.automation", by="recipe"),
        examples=["appointment/customer_cancelled"],
    )


class RecipeCardOut(Schema):
    """What the assistant's card says of a ready-made automation, as its card on the screen says it."""

    name: str
    summary: str = Field(title=gettext_noop("What it does"))
    grants: list[Annotated[str, Field(json_schema_extra=IN_OWN_WORDS)]] = Field(
        title=gettext_noop("What it may do, and why"),
        description="Each permission it asks for, by the action's name, with the sentence of the app that brings it.",
    )


class RecipeGrantOut(Schema):
    operation: ActionName = Field(description="The action or read it asks permission for, by name.")
    reason: str = Field(description="Why it asks for it, in the words of the app that brings it.")


class RecipeInstalledOut(Schema):
    flow_id: UUID = Field(description="The id of the automation built here from the recipe.")
    name: str = Field(description="That automation's name, as the owner may have renamed it.")
    enabled: bool = Field(description="true: it is on; false: it is paused.")
    outdated: bool = Field(description="Its app brings a newer version than the one it was built or restored from.")
    missing_grants: list[ActionName] = Field(description="The actions and reads its steps run that it may not run yet.")
    repair: dict[str, dict[str, Any]] = Field(
        description="The «Only when…» clauses its app added since the version it was built from; empty: nothing to repair."
    )


class RecipeOut(Schema):
    ref: str = Field(description="`<app>/<id>`: what `flow.recipe.enable` and the others take.")
    app: str = Field(description="The app that brings it, by its id.", examples=["appointment"])
    app_name: str = Field(description="That app's name, in the reader's language.", examples=["Appointments"])
    icon: str = Field(description="That app's icon, as an Iconify name.", examples=["ion:calendar-outline"])
    id: str = Field(description="Its id within that app.", examples=["customer_cancelled"])
    name: str = Field(description="Its name, in the reader's language.", examples=["Fill the gap when a customer cancels"])
    summary: str = Field(description="What it does, in one sentence.")
    description: str = Field(description="More on when it starts and what it does.")
    trigger: WrittenTrigger = Field(description="When it starts, by its `kind`, as an automation writes it.")
    steps: WrittenSteps = Field(description="What it does, in order, as an automation writes its steps.")
    grants: list[RecipeGrantOut] = Field(description="The permissions it asks for, each with why.")
    installed: RecipeInstalledOut | None = Field(description="The automation this business built from it, if any.")


class RecipeSetAsideOut(Schema):
    ref: str = Field(description="`<app>/<id>` of the recipe.")
    app: str = Field(description="The app that brings it, by its id.")
    app_name: str = Field(description="That app's name, in the reader's language.")
    name: str = Field(description="Its name, in the reader's language.")
    code: str = Field(description="`flow.recipe_needs_apps` or `flow.recipe_invalid`.")
    message: str = Field(description="Why this business cannot use it, in the reader's language.")
    apps: list[str] = Field(description="The apps it needs that this business does not have.")


class RecipeListOut(Schema):
    recipes: list[RecipeOut] = Field(description="The ready-made automations this business can turn on.")
    set_aside: list[RecipeSetAsideOut] = Field(description="The ones it cannot use, each with why.")


class RecipeEnabledOut(Schema):
    created: bool = Field(description="true: it was built now; false: it already existed and was switched on.")
    flow: FlowOut = Field(description="The automation, as it is now.")
