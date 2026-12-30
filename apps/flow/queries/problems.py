"""Why a document cannot be saved: what it names that this business does not have, has turned off or may
not leave to an automation, by field."""

from typing import Any

from django.utils.translation import gettext_lazy as _
from live.context import Scope

from apps.flow import document, phrasing
from base import assistant as hub_assistant
from apps.flow.models import Secret

from .catalog import (
    asks_first,
    catalog_events,
    _events_of,
    _grantable_of,
    grantable_operations,
    installed_apps,
    needs_a_person,
)
from .pinned import pinned_problem

UNKNOWN_EVENT = _("That does not happen in this business: “%(name)s”.")
UNKNOWN_ACTION = _("That action does not exist in this business: “%(name)s”.")
#: Off is not «does not exist» (hub#1054): what is missing is of an app the business turned off, and it comes back on.
OFF_EVENT = _(
    "“%(name)s” is from %(app)s, which is off in this business: turn it on in Apps, or choose another event."
)
OFF_ACTION = _(
    "“%(name)s” is from %(app)s, which is off in this business: turn it on in Apps, or choose another action."
)
NOT_AN_ACTION = _("“%(name)s” only reads: use “Look something up”.")
NOT_A_READ = _("“%(name)s” changes data: use “Do something”.")
HIGH_RISK = _("“%(name)s” needs a person in front: an automation cannot do it.")
ASK_FIRST_ONLY = _("“%(name)s” needs a person's yes first: choose “Ask me first”.")
#: The code of a refusal of an action that needs a person, when it is saved, granted or run.
HIGH_RISK_CODE = "flow.high_risk"
NO_SECRET = _("There is no secret called “%(name)s”.")
BAD_HTTP_GRANT = _("“%(name)s” is no address this automation can be allowed to call.")
NOT_FOR_THE_ASSISTANT = _("The assistant cannot use “%(name)s”.")


def _app_name(label: str) -> str:
    return str(installed_apps()[label].verbose_name)


def _action(name: str) -> str:
    """The operation ``name`` as the screens name it, in the language of the refusal."""
    return phrasing.action_words(name, phrasing.current())


def _event(name: str) -> str:
    return phrasing.event_label(name, phrasing.current())


def operation_problem(  # noqa: PLR0911
    scope: Scope, name: str, kind: str | None = None, *, asking: bool = False
) -> tuple[str, str] | None:
    """``(code, message)`` of why an automation may not run the operation ``name`` (as a step of
    ``kind``, when given; for a step that asks first, ``asking``), or ``None`` when it may. A call's origin
    (``http:https://host``) is checked as an address."""
    if name.startswith(document.HTTP_GRANT) and kind is None:
        address = name[len(document.HTTP_GRANT) :]
        if document.origin(address) != address:
            return "invalid_payload", str(BAD_HTTP_GRANT) % {"name": address}
        return None
    op = grantable_operations(scope).get(name)
    if op is None:
        off = _grantable_of(installed_apps()).get(name)
        if off is not None:
            return "invalid_payload", str(OFF_ACTION) % {"name": _action(name), "app": _app_name(off.app_label)}
        return "invalid_payload", str(UNKNOWN_ACTION) % {"name": _action(name)}
    if needs_a_person(op) and not (asking and asks_first(op)):
        message = ASK_FIRST_ONLY if kind is None and asks_first(op) else HIGH_RISK
        return HIGH_RISK_CODE, str(message) % {"name": _action(name)}
    if kind == "command" and op.kind != "command":
        return "invalid_payload", str(NOT_AN_ACTION) % {"name": _action(name)}
    if kind == "query" and op.kind != "query":
        return "invalid_payload", str(NOT_A_READ) % {"name": _action(name)}
    return None


def _secret_problems(step: Any, kept: set[str]) -> dict[str, str]:
    """The secrets a call names that are not kept (FLOW-F26), each next to the field that reads it."""
    fields = (("url", step.url), ("headers", " ".join(step.headers.values())), ("body", step.body))
    return {
        next(field for field, text in fields if f"secret.{name}" in text): str(NO_SECRET) % {"name": name}
        for name in reversed(document.secret_names(step.model_dump()))
        if name not in kept
    }


def _tool_problem(scope: Scope, name: str, *, asking: bool) -> tuple[str, str] | None:
    problem = operation_problem(scope, name, asking=asking)
    if problem is None and not hub_assistant.tools.is_tool(grantable_operations(scope)[name]):
        return "invalid_payload", str(NOT_FOR_THE_ASSISTANT) % {"name": _action(name)}
    return problem


def _assistant_problems(scope: Scope, step: Any) -> dict[str, tuple[str, str]]:
    """``{field: (code, message)}`` of an «Ask the assistant» step: the first tool it may not use, its fixed data and
    its notice to wait."""
    found = {}
    tools = (_tool_problem(scope, name, asking=step.mode == "ask") for name in step.tools)
    if (problem := next((problem for problem in tools if problem is not None), None)) is not None:
        found["tools"] = problem
    if (pinned := pinned_problem(scope, step.tools, step.pinned or {})) is not None:
        found["pinned"] = ("invalid_payload", pinned)
    notices = [notice for notice in (step.waiting, step.waiting and step.waiting.unanswered) if notice]
    refused = (operation_problem(scope, notice.operation, "command") for notice in notices)
    if (problem := next((problem for problem in refused if problem is not None), None)) is not None:
        found["waiting"] = problem
    return found


def _event_problem(scope: Scope, event: str) -> str | None:
    if event in catalog_events(scope):
        return None
    off = _events_of(installed_apps()).get(event)
    if off is None:
        return str(UNKNOWN_EVENT) % {"name": _event(event)}
    return str(OFF_EVENT) % {"name": _event(event), "app": str(off.verbose_name)}


def catalog_problems(scope: Scope, trigger: Any, steps: list[Any]) -> tuple[dict[str, str], str]:
    """What a document names that this business does not have, by field (``trigger.event``,
    ``steps.<n>.operation``), and the code of the refusal: ``flow.high_risk`` when a step needs a
    person in front, ``invalid_payload`` otherwise."""
    problems: dict[str, str] = {}
    codes: set[str] = set()
    if trigger is not None and trigger.kind == "event" and (problem := _event_problem(scope, trigger.event)):
        problems["trigger.event"] = problem
    kept = set(Secret.objects.values_list("name", flat=True)) if any(step.kind == "http" for step in steps) else set()
    for index, step in enumerate(steps):
        found: dict[str, tuple[str, str]] = {}
        if step.kind == "http":
            problems |= {f"steps.{index}.{field}": said for field, said in _secret_problems(step, kept).items()}
        elif step.kind == "assistant":
            found = _assistant_problems(scope, step)
        elif step.kind in ("command", "query") and (refused := operation_problem(scope, step.operation, step.kind)):
            found = {"operation": refused}
        for field, (code, said) in found.items():
            problems[f"steps.{index}.{field}"] = said
            codes.add(code)
    return problems, HIGH_RISK_CODE if HIGH_RISK_CODE in codes else "invalid_payload"
