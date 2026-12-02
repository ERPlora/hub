"""A signed call of erplora.com that runs an operation on the business its body names (``hub``: its slug): what the doors
of WhatsApp (``base.internal_whatsapp``) and of the support chat (``base.internal_support``) share.

The business's host gate answers first (404 ``not_found`` unknown, 410 gone, 503 being prepared, 402 suspended), then
what the door itself asks of it (``refused_by``), and the operation runs as the system on that business, whose refusals
are answered with their own envelope. The door enters the business's hub (``use_hub``) before it asks anything of it: the
host erplora.com calls, ``hub.erplora.internal``, opens no context. A database that fails there is 503
``base.hub_unavailable``, logged: erplora.com keeps what it had to say and tries again.
"""

import logging
from collections.abc import Callable

from django.db import DatabaseError
from django.http import HttpRequest, HttpResponse, JsonResponse
from live.context import Scope, system_context

from base import registry
from base.internal import _body_object, _operation_call, _payload_invalid, _unavailable, refuse
from base.tenancy.context import use_hub
from base.tenancy.identity import HubIdentityMismatch
from control.models.hubs import Hub

# Every door of /internal logs as one: the alarms and the tests read ``base.internal``.
logger = logging.getLogger("base.internal")

#: What a door asks of the business before its operation runs, inside it: its refusal, or ``None`` to go on.
Refusal = Callable[[Scope], HttpResponse | None]


def business_call(request: HttpRequest, name: str, *, refused_by: Refusal | None = None) -> HttpResponse:
    """Runs ``name`` as the system on the business the body names, with the rest of the body."""
    body = _body_object(request)
    if body is None:
        return _payload_invalid("The body is not a JSON object.")
    slug = body.pop("hub", None)
    if not isinstance(slug, str) or not slug:
        return _without_a_business()
    hub = registry.hub_by_slug(slug)
    closed = registry.refusal(hub)
    if closed is not None:
        return refuse(closed.status, closed.code, closed.message)
    return _inside(hub, Scope("host", slug), name, body, refused_by)


def _without_a_business() -> JsonResponse:
    return JsonResponse(
        {
            "error": {
                "code": "internal.payload_invalid",
                "message": "The body is out of contract.",
                "fields": {"hub": "The business's slug is required."},
            }
        },
        status=422,
    )


def _inside(hub: Hub, scope: Scope, name: str, body: dict, refused_by: Refusal | None) -> HttpResponse:
    try:
        with use_hub(hub):
            refused = refused_by(scope) if refused_by is not None else None
            if refused is not None:
                return refused
            answer, refused = _operation_call(name, body, system_context(scope))
    except HubIdentityMismatch:
        # Not its own: nothing is served from it and an alarm is raised, as on its host (base.middleware).
        logger.critical(
            "base.hub_unavailable hub=%s: its database is not its own; %s refused.", scope.key, name, exc_info=True
        )
        return _unavailable()
    except DatabaseError:
        logger.warning(
            "base.hub_unreachable hub=%s: %s could not reach its database now.", scope.key, name, exc_info=True
        )
        return _unavailable()
    return refused or JsonResponse(answer.model_dump(mode="json"))
