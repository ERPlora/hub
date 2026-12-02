"""The assistant's card for an automation, a draft (``flow.draft.propose``), a new one (``flow.flow.create``) or a change
(``flow.flow.update``): its name, when it starts and each step, in the words the Automations list and editor say them
(``phrasing``), never the codes of its definition. The steps a new one or a change sends are said by ``steps``
(``ai={"items": …}``, ``base.assistant.card_items``); a draft's, inside its definition, by its own summary."""

from django.utils.translation import gettext, gettext_noop
from live.context import OperationContext
from pydantic import BaseModel, ValidationError

from apps.flow import phrasing
from apps.flow.schemas.drafts import DraftProposeIn
from apps.flow.schemas.fields import STARTS_WITH, UNTITLED
from apps.flow.schemas.flows import CreateIn, UpdateIn
from apps.flow.schemas.steps import Step
from base.assistant import card_order

STEPS = gettext_noop("Steps")
_unnamed = card_order.unnamed("flow.flow.create", UNTITLED, "name", "trigger", "steps", "draft_id")


def draft(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """A draft's name, when it starts and its steps, in place of its definition. Data the write refuses keep the card
    as they came."""
    try:
        data = DraftProposeIn.model_validate(arguments)
    except ValidationError:
        return fields
    definition = data.definition.model_dump(mode="json", exclude_none=True)
    # A draft without a trigger starts only by hand: that is said too.
    when = _when(definition.get("trigger"), phrasing.current(), _said_at(fields, "definition", "trigger"))
    each = _steps_in_words(definition["steps"])
    said = {"name": "steps", "label": gettext(STEPS), "kind": "list", "named": True, "value": each}
    return card_order.put_first(fields, ("name",), when, said, dropped=("definition",))


def steps(ctx: OperationContext, sent: list[Step]) -> list[str]:
    """Each step a new automation or a change sends, as the editor says it."""
    return _steps_in_words([step.model_dump(mode="json", exclude_none=True) for step in sent])


def _steps_in_words(given: list[dict]) -> list[str]:
    """Each step of ``given``, with the steps of its automation: a datum a later step reads, by the step that leaves it."""
    said = phrasing.current(given)
    return [phrasing.describe_step(step, said) for step in given]


def automation(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """A new automation: its name, then when it starts in place of its trigger's codes, when it is given one (one made
    from a draft may be given only the draft); one given nothing, by the name it will have."""
    return _when_first(CreateIn, arguments, _unnamed(ctx, arguments, fields), ("name",))


def change(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """A change of an automation: which one first, then when it will start, in place of its trigger's codes, when the
    change gives one."""
    return _when_first(UpdateIn, arguments, fields, ("id", "flow", "name"))


def _when_first(schema: type[BaseModel], arguments: dict, fields: list[dict], whose: tuple[str, ...]) -> list[dict]:
    """Data the write refuses keep the card as they came."""
    try:
        data = schema.model_validate(arguments)
    except ValidationError:
        return fields
    if "trigger" not in arguments or data.trigger is None:
        return fields
    trigger = data.model_dump(mode="json", exclude_none=True)["trigger"]
    when = _when(trigger, phrasing.current(), _said_at(fields, "trigger"))
    return card_order.put_first(fields, whose, when, dropped=("trigger",))


def _said_at(fields: list[dict], name: str, *within: str) -> str:
    """The moment of a trigger that runs once as the card already says it, at the business's hour; '' without one."""
    value = next((field["value"] for field in fields if field["name"] == name), None)
    for key in within:
        value = value.get(key) if isinstance(value, dict) else None
    return str(value.get("at") or "") if isinstance(value, dict) else ""


def _when(trigger: dict | None, said: phrasing.Phrasing, at: str) -> dict:
    """When an automation starts, as the list says it: the datum that takes the place of its trigger."""
    return {"name": "when", "label": gettext(STARTS_WITH), "kind": "text", "value": phrasing.describe_trigger(trigger, said, at)}
