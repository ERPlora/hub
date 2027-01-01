"""How the agent calls an operation: in the name of an app it is assigned to, through the same door as the API's routes
(its validation, its permission, its app turned on), signing as itself and never what the platform forbids."""

from typing import Any

from django.conf import settings
from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.assistant import ToolOutcome, error_content
from live.context import OperationContext, Scope
from live.errors import AppInactive, NotFound, OperationError, PermissionDenied
from live.operations import Operation, registry

from apps.agent.prohibited import BY_OPERATION
from apps.agent.queries import is_assigned
from apps.agent.task import Task
from base.acting_alone import permissions_for, reads_of
from base.actors import AGENT
from base.agent_plan import agent_plan
from base.apps_on import active_apps
from base.assistant import tools
from base.caused_by import caused_by
from base.entitlement import requires_of, turned_off
from base.operations import call as run_as
from base.routed import serves
from base.system import app_name

NOT_IN_PLAN = _("This business has no agent: its plan does not include it.")
NOT_ASSIGNED = _("The agent is not assigned to %(app)s.")
UNKNOWN = _("The agent has no operation “%(name)s”.")
PROHIBITED = _("The agent never does this: %(title)s. %(reason)s")

#: Why a business has no agent for an app (``must_work_in``), or erplora.com's word for a plan without it.
NO_AGENT = frozenset({AppInactive.code, "agent.not_in_plan", "agent.not_assigned", "agent.not_included"})


class AgentNotInPlan(OperationError):
    status = 402
    code = "agent.not_in_plan"


def can(name: str) -> bool:
    """Whether the agent may ever run the operation ``name``: a route of the API serves it and it is not forbidden."""
    return name in registry and serves(name) and name not in BY_OPERATION


def run(scope: Scope, task: Task, name: str, arguments: str) -> ToolOutcome:
    """The operation ``name`` with the model's ``arguments`` (JSON text) as the agent working on ``task``, and what the
    model hears: its result as the screens write it (``base.assistant.tools.run``) or why it was refused."""
    try:
        ctx = context_for(scope, task.app, name, language=task.language)
    except OperationError as refused:
        return ToolOutcome("refused", refused.code, error_content(refused.code, str(refused)))
    with caused_by(task.cause):
        return tools.run(ctx, registry[name], arguments)


def call(scope: Scope, app: str, name: str, data: dict, *, language: str) -> Any:
    """Runs the operation ``name`` with ``data`` as the agent working for ``app``."""
    return run_as(context_for(scope, app, name, language=language), name, data)


def context_for(scope: Scope, app: str, name: str, *, language: str) -> OperationContext:
    """What the agent, working for ``app``, runs the operation ``name`` with, or the refusal that says why it may not.

    It is good for that operation alone: another one may be forbidden and open with the same permission, so whoever runs
    several asks for a context for each (:func:`call`)."""
    must_work_in(scope, app, language)
    with translation.override(language):
        _must_be_allowed(name)
    return OperationContext(scope=scope, actor=AGENT, permissions=_permissions(registry[name]), language=language)


def _permissions(op: Operation) -> frozenset[str]:
    """What an operation with nobody in front holds (``permissions_for``) and the reads of the apps its own app requires,
    which it asks for what it needs: an order, Customers for its customer and Inventory for its products."""
    behind = (reads_of(label) for label in requires_of(op.app_label))
    return permissions_for(op).union(*behind)


def must_work_in(scope: Scope, app: str, language: str) -> None:
    """Refuses, in ``language``, what the agent may not do for ``app``: a plan without it, an app off or not its own."""
    active = active_apps(scope)
    for label in ("agent", app):
        if label not in active:
            raise AppInactive(turned_off(label, language))
    with translation.override(language):
        if not agent_plan(scope).included:
            raise AgentNotInPlan(str(NOT_IN_PLAN))
        if not is_assigned(app):
            raise PermissionDenied(str(NOT_ASSIGNED) % {"app": app_name(app)}, code="agent.not_assigned")


def works_in(scope: Scope, app: str) -> bool:
    """Whether the business has the agent and it works for ``app``."""
    try:
        must_work_in(scope, app, settings.LANGUAGE_CODE)
    except OperationError:
        return False
    return True


def _must_be_allowed(name: str) -> None:
    if name not in registry or not serves(name):
        raise NotFound(str(UNKNOWN) % {"name": name}, code="agent.operation_unknown")
    never = BY_OPERATION.get(name)
    if never is not None:
        raise PermissionDenied(
            str(PROHIBITED) % {"title": never.title, "reason": never.reason}, code="agent.prohibited"
        )
