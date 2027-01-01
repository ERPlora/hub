"""Write operations of the agent: remove it from an app or assign it again, and choose how much it thinks."""

from typing import Any

from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import AppInactive, InvalidPayload
from live.operations import operation
from live.outbox import record_event

from apps.agent.apps import MANAGE
from apps.agent.events import ASSIGNED, SETTINGS_UPDATED, UNASSIGNED
from apps.agent.models import Assignment, Settings
from apps.agent.queries import assignment, is_assigned
from apps.agent.schemas import AssignmentOut, AssignmentRefIn, SettingsOut, SettingsUpdateIn
from apps.agent.work import apps_with_work
from base.apps_on import active_apps
from base.entitlement import turned_off
from base.services.single_row import locked_single_row

NO_WORK = _("The agent has no work in this app.")


@operation(
    "agent.assignment.assign",
    kind="command",
    permission=MANAGE,
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    input=AssignmentRefIn,
    output=AssignmentOut,
    ai={
        "description": "Assign the business's agent again to WhatsApp or Automations, so it works there on its own. Read "
        "agent.assignment.list first for its id; it must be turned on.",
        "risk": "normal",
        "asks": {
            "en": ("put the agent to work on WhatsApp", "assign the agent to Automations"),
            "es": ("asigna el agente a WhatsApp", "asigna el agente a Automatizaciones"),
        },
    },
)
def assign(ctx: OperationContext, data: AssignmentRefIn) -> dict:
    """Assigns the business's agent to an app it has work in, WhatsApp or Automations, so it works there on its own.
    The app must be turned on; one with no work for the agent is refused, and one already assigned stays as it is."""
    config = _with_work(ctx, data.app)
    if config.label not in active_apps(ctx.scope):
        raise AppInactive(turned_off(config.label, ctx.language))
    if not is_assigned(config.label):
        _choose(config.label, assigned=True)
        record_event(ctx, ASSIGNED, {"app": config.label})
    return assignment(ctx, config)


@operation(
    "agent.assignment.unassign",
    kind="command",
    permission=MANAGE,
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    input=AssignmentRefIn,
    output=AssignmentOut,
    ai={
        "description": "Stop the business's agent working in WhatsApp or Automations: from then on it does nothing "
        "there. What it already did stays. Read agent.assignment.list first for its id.",
        "risk": "normal",
        "asks": {
            "en": ("take the agent off WhatsApp", "I don't want the agent in Automations any more"),
            "es": ("saca al agente de WhatsApp", "ya no quiero al agente en Automatizaciones"),
        },
    },
)
def unassign(ctx: OperationContext, data: AssignmentRefIn) -> dict:
    """Takes the business's agent off an app it has work in, WhatsApp or Automations: from then on it does nothing
    there. What it already did stays; one with no work for the agent is refused."""
    config = _with_work(ctx, data.app)
    if is_assigned(config.label):
        _choose(config.label, assigned=False)
        record_event(ctx, UNASSIGNED, {"app": config.label})
    return assignment(ctx, config)


@operation(
    "agent.settings.update",
    kind="command",
    permission=MANAGE,
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    input=SettingsUpdateIn,
    output=SettingsOut,
    ai={
        "description": "Choose how much the business's agent thinks each reply, everywhere it works: normal or deep. A deep "
        "reply counts as two of the month's: say so before turning it on.",
        "risk": "normal",
        "asks": {
            "en": ("make the agent think more", "put the agent back to normal"),
            "es": ("que el agente piense más", "vuelve a poner el agente en normal"),
        },
    },
)
def update_settings(ctx: OperationContext, data: SettingsUpdateIn) -> dict:
    """Chooses how much the business's agent thinks each reply, everywhere it works: normal or deep. A deep reply
    counts as two of the replies the business has a month."""
    row = locked_single_row(Settings)
    if row.level != data.level:
        row.level, row.updated_by = data.level, str(ctx.actor or "")
        row.save()
        record_event(ctx, SETTINGS_UPDATED, {"level": data.level})
    return {"level": row.level}


def _choose(app: str, *, assigned: bool) -> None:
    Assignment.objects.update_or_create(app=app, defaults={"assigned": assigned})


def _with_work(ctx: OperationContext, app: str) -> Any:
    config = next((config for config in apps_with_work() if config.label == app), None)
    if config is None:
        with translation.override(ctx.language):
            message = str(NO_WORK)
        raise InvalidPayload(message, code="agent.no_work", fields={"app": message})
    return config
