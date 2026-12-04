"""The door of a third party's signed notice (a bank's payment notification), without a session: ``POST
/p/<slug>/notify/<operation>`` on the hub's own host, with the notice's fields as a form.

An app takes notices by naming, in its ``LiveAppConfig``, the permissions of its own they come with:
``public_notifications = ["<label>.<permission>"]``. The door runs the operations asking exactly one of them, as nobody
signed in and with that permission alone, as the public pages' calls (``base.public_door``); another's permission, or one
the app does not declare, takes nothing.

What authenticates a notice is its signature, which **the operation checks before it reads or answers anything**: the
door knows no secret and lets the form through as it came. A server outside has no CSRF token, so there is none to ask
for, and nothing else of the request is believed either: the operation gets its form and the business of the host, no
cookie, session nor header, and speaks the business's language, not the sender's.

A body may weigh :data:`MAX_BODY`, and one address may send a business :data:`LIMIT` notices per :data:`WINDOW` seconds.
Another business's slug, an app that is off and an operation no app takes are one and the same 404.
"""

import logging
from dataclasses import replace
from typing import Any

from django.conf import settings
from django.core import checks
from django.http import HttpRequest, HttpResponse
from django.utils import translation
from django.utils.translation import gettext
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST
from live.context import OperationContext
from live.errors import InvalidPayload
from live.meta import all_live_app_configs
from live.operations import registry

from base.public_door import Entry, enveloped, entry_of, opened, owns, run, visitor
from base.request_body import accept_body_up_to
from base.throttle import RateLimited, allow, client_key

logger = logging.getLogger(__name__)

#: Where an app names the permissions its notices come with, in its ``LiveAppConfig``.
PUBLIC_NOTIFICATIONS = "public_notifications"
#: The only body a notice comes in.
FORM = "application/x-www-form-urlencoded"
#: The largest body read: a notice is a few fields, of some KB at most.
MAX_BODY = 16 * 1024
#: Notices one address (``base.throttle.client_key``) may send a business within :data:`WINDOW` seconds.
LIMIT = 60
WINDOW = 60


def notices() -> list[Entry]:
    """Every notice the installed apps take; what ``base.E023`` refuses is left out."""
    return [
        Entry(config.label, permission)
        for config in all_live_app_configs()
        if not _problems(config)
        for permission in getattr(config, PUBLIC_NOTIFICATIONS, [])
    ]


@checks.register("base")
def check_public_notifications(app_configs=None, **kwargs) -> list[checks.CheckMessage]:
    """``base.E023``: an app declares in ``public_notifications`` a list of permissions of its own that it declares."""
    return [
        checks.Error(
            f"{config.label}'s {PUBLIC_NOTIFICATIONS} {problem}.",
            hint=f'An app takes notices with permissions of its own: {PUBLIC_NOTIFICATIONS} = ["<label>.<permission>"].',
            obj=config,
            id="base.E023",
        )
        for config in all_live_app_configs()
        for problem in _problems(config)
    ]


def _problems(config) -> list[str]:
    """What is wrong with the notices ``config`` declares (none declared: nothing)."""
    declared = getattr(config, PUBLIC_NOTIFICATIONS, [])
    if not isinstance(declared, list) or not all(isinstance(item, str) for item in declared):
        return ["is not a list of permissions"]
    return [
        f"takes notices with {permission!r}, not a permission of {config.label}'s own"
        for permission in declared
        if not owns(config, permission)
    ]


@csrf_exempt
@never_cache
@require_POST
@accept_body_up_to(MAX_BODY)
@enveloped
def notify(request: HttpRequest, slug: str, operation: str) -> HttpResponse:
    op = registry.get(operation)
    notice = opened(request, slug, entry_of(op, notices()))
    _count(request)
    data = op.input.model_validate(_form(request))
    sender = _sender(request, notice)
    with translation.override(sender.language):
        return run(request, op, sender, data)


def _count(request: HttpRequest) -> None:
    """One more notice of this sender to the business; 429 past the limit. Not counted when the cache does not answer
    (logged): nobody sends a payment's notice twice, and its signature holds on its own."""
    try:
        within = allow(f"public_notices:{request.hub.slug}:{client_key(request)}", limit=LIMIT, window=WINDOW)
    except Exception:
        logger.exception("The limit of notices is off for this one: the cache did not answer.")
        return
    if not within:
        raise RateLimited


def _form(request: HttpRequest) -> dict[str, Any]:
    """The form's fields, each with its value; one sent more than once, with all of them, which an input that asks for
    one refuses: which of them was signed is not for the door to choose."""
    if request.content_type != FORM:
        raise InvalidPayload(gettext("The request could not be read."))
    # A form is UTF-8 whatever charset its sender names (Java's clients say Latin-1), which Django would refuse.
    request.encoding = "utf-8"
    return {name: values[0] if len(values) == 1 else values for name, values in request.POST.lists()}


def _sender(request: HttpRequest, notice: Entry) -> OperationContext:
    """Nobody, with the notice's permission, as the pages' visitor; the form is all that comes from the request."""
    return replace(visitor(request, notice), language=request.hub.language or settings.LANGUAGE_CODE, request=None)
