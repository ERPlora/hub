"""Write operations of the agent: assign it to an app or remove it from one."""

from typing import Any

from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import AppInactive, InvalidPayload
from live.operations import operation
from live.outbox import record_event

from apps.agent.apps import MANAGE
from apps.agent.events import ASSIGNED, REMOVED
from apps.agent.models import Assignment
from apps.agent.queries import assignment
from apps.agent.schemas import AssignmentOut, AssignmentRefIn
from apps.agent.work import apps_with_work
from base.apps_on import active_apps
from base.entitlement import turned_off

NO_WORK = _("The agent has no work in this app.")


@operation(
    "agent.assignment.assign",
    kind="command",
    permission=MANAGE,
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    input=AssignmentRefIn,
    output=AssignmentOut,
    ai={
        "description": "Assign the business's agent to an app, so it works there on its own when nobody is there. Read "
        "agent.assignment.list first for the app's id; the app must be turned on.",
        "risk": "normal",
        "check": "agent.assignment.list",
        "asks": {
            "en": ("put the agent to work on WhatsApp", "assign the agent to Automations"),
            "es": ("pon al agente a trabajar en WhatsApp", "asigna el agente a Automatizaciones"),
        },
    },
)
def assign(ctx: OperationContext, data: AssignmentRefIn) -> dict:
    config = _with_work(ctx, data.app)
    if config.label not in active_apps(ctx.scope):
        raise AppInactive(turned_off(config.label, ctx.language))
    _row, created = Assignment.objects.get_or_create(app=config.label)
    if created:
        record_event(ctx, ASSIGNED, {"app": config.label})
    return assignment(ctx, config)


@operation(
    "agent.assignment.remove",
    kind="command",
    permission=MANAGE,
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    input=AssignmentRefIn,
    output=AssignmentOut,
    ai={
        "description": "Remove the business's agent from an app: from then on it does nothing there. What it already did "
        "stays. Read agent.assignment.list first for the app's id.",
        "risk": "normal",
        "check": "agent.assignment.list",
        "asks": {
            "en": ("take the agent off WhatsApp", "I don't want the agent in Automations any more"),
            "es": ("quita el agente de WhatsApp", "ya no quiero al agente en Automatizaciones"),
        },
    },
)
def remove(ctx: OperationContext, data: AssignmentRefIn) -> dict:
    config = _with_work(ctx, data.app)
    deleted, _rows = Assignment.objects.filter(app=config.label).delete()
    if deleted:
        record_event(ctx, REMOVED, {"app": config.label})
    return assignment(ctx, config)


def _with_work(ctx: OperationContext, app: str) -> Any:
    config = next((config for config in apps_with_work() if config.label == app), None)
    if config is None:
        with translation.override(ctx.language):
            message = str(NO_WORK)
        raise InvalidPayload(message, code="agent.no_work", fields={"app": message})
    return config
