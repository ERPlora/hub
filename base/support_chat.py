"""The support chat between a person of the business and ERPlora's support: the hub's side of erplora.com's doors.

erplora.com keeps the conversation, one per account, and its files; the hub asks it for them when the person does and
keeps no copy. ``ask`` posts JSON to one of its ``/internal/support`` doors, the one of «Report a problem» too
(``base.services.support_report``), signed v1 + v2 like every internal call, with the account of the session and the business. What each refusal says to the person is here too: erplora.com out of reach,
or refusing, is always said with the address to write to. Nothing a person or support writes is ever logged.
"""

import json
import logging
import time
from collections.abc import Callable
from dataclasses import dataclass, replace
from email.message import Message

import httpx
from django.conf import settings
from django.http import HttpResponse
from django.utils.http import content_disposition_header
from django.utils.translation import gettext
from live.context import OperationContext
from live.errors import NotFound, OperationError, PermissionDenied
from ninja import Schema
from pydantic import ValidationError

from base import auth, signing
from base.account_session import session_account
from base.media import FILE_CSP

logger = logging.getLogger(__name__)

#: The files of one message together: an email carries them, and base64 makes them a third bigger on their way to
#: mailboxes that take 25 MB.
MAX_FILES_BYTES = 20 * 1024 * 1024
#: Characters of the browser a message sends: erplora.com keeps as many.
BROWSER_MAX = 300

#: Seconds erplora.com is waited for: to connect, to answer and, with files (up to 28 MB up or 20 MB down), to answer.
CONNECT_SECONDS = 5.0
ANSWER_SECONDS = 15.0
FILES_SECONDS = 90.0

#: What the page shows as it is; any other file is only downloaded.
SHOWN_TYPES = frozenset(
    {"image/png", "image/jpeg", "image/webp", "image/gif", "video/mp4", "video/webm", "video/quicktime"}
)
DOWNLOADED_TYPE = "application/octet-stream"


def account_of(ctx: OperationContext) -> str:
    """The account support answers to, or the refusal that says how to talk to it."""
    account = session_account(ctx)
    if account is None:
        raise PermissionDenied(
            gettext("Sign in with your erplora.com account to talk to support."), code="base.support_needs_account"
        )
    return account


def not_sent() -> OperationError:
    return OperationError(
        gettext("We could not send your message. Write to us directly at %(email)s.") % {"email": settings.SUPPORT_EMAIL},
        code="base.support_message_not_sent",
        status=503,
    )


def unavailable() -> OperationError:
    return OperationError(
        gettext("We could not open your conversation with support. Try again, or write to us at %(email)s.")
        % {"email": settings.SUPPORT_EMAIL},
        code="base.support_unavailable",
        status=503,
    )


def file_missing() -> OperationError:
    return NotFound(gettext("That file is no longer in the conversation."), code="base.support_file_missing")


@dataclass(frozen=True)
class Door:
    """A door of erplora.com and what its refusals are to the person: ``failed``, and ``missing`` for what it does not
    have (a 404), when that is not a failure."""

    path: str
    failed: Callable[[], OperationError] = unavailable
    missing: Callable[[], OperationError] | None = None
    seconds: float = ANSWER_SECONDS


SEND = Door("/internal/support/messages/send", failed=not_sent)
SEND_FILES = replace(SEND, seconds=FILES_SECONDS)
MESSAGES = Door("/internal/support/messages/list")
READ = Door("/internal/support/messages/read")
ATTACHMENT = Door("/internal/support/attachments/get", missing=file_missing, seconds=FILES_SECONDS)


def ask(ctx: OperationContext, door: Door, payload: dict) -> httpx.Response:
    """erplora.com's 200 at ``door`` to ``payload``, with who asks and from which business. Its limit is said as «Too many
    attempts» and any other refusal as the door's."""
    hub = ctx.request.hub
    body = json.dumps({"account": account_of(ctx), "hub": hub.slug, "hub_id": str(hub.id), **payload}).encode()
    headers = {
        "Content-Type": "application/json",
        **signing.signed_headers("POST", door.path, body, int(time.time()), settings.INTERNAL_SHARED_SECRET),
    }
    try:
        with httpx.Client(timeout=httpx.Timeout(door.seconds, connect=CONNECT_SECONDS)) as client:
            response = client.post(auth.saas_internal_url(door.path), content=body, headers=headers)
    except (httpx.HTTPError, httpx.InvalidURL) as error:
        logger.warning("base.support_chat_failed hub=%s: %s was not answered (%s).", hub.slug, door.path, error)
        raise door.failed() from None
    if response.status_code == 200:
        return response
    if response.status_code == 429:
        raise OperationError(
            gettext("Too many attempts. Please try again in a few minutes."), code="base.too_many_attempts", status=429
        )
    if response.status_code == 404 and door.missing is not None:
        raise door.missing()
    logger.warning("base.support_chat_failed hub=%s: %s answered %s.", hub.slug, door.path, response.status_code)
    raise door.failed()


def answered[Answer: Schema](ctx: OperationContext, door: Door, payload: dict, answer: type[Answer]) -> Answer:
    """``ask`` read as ``answer``; one that is not in its contract is the door's failure."""
    response = ask(ctx, door, payload)
    try:
        return answer.model_validate_json(response.content)
    except ValidationError:
        logger.warning("base.support_chat_failed hub=%s: %s answered out of contract.", ctx.request.hub.slug, door.path)
        raise door.failed() from None


def file_name(response: httpx.Response) -> str:
    """The name erplora.com gives the file it answers; ``""`` when it gives none."""
    header = Message()
    header["Content-Disposition"] = response.headers.get("Content-Disposition", "")
    return header.get_filename("")


def file_response(content: bytes, content_type: str, name: str) -> HttpResponse:
    """A file of the conversation for its person, from the hub's own address: never cached, sandboxed if opened on its
    own, and shown only when it is a photo or a video (anything else could run as a page of the hub)."""
    shown = content_type in SHOWN_TYPES
    response = HttpResponse(content, content_type=content_type if shown else DOWNLOADED_TYPE)
    disposition = content_disposition_header(as_attachment=not shown, filename=name)
    if disposition:
        response["Content-Disposition"] = disposition
    response["Cache-Control"] = "private, no-store"
    response._csp_config = FILE_CSP
    return response
