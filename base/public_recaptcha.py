"""reCAPTCHA Enterprise at the public door: is the one who sends from a business's public page a person?

An operation whose input is ``RecaptchaIn`` (the chat's message, the online booking) is a send: its page's
script asks Google's ``enterprise.js`` for a token of the send's action and posts it in ``recaptcha_token``, and the
door has Google assess it before running the operation (``live.recaptcha.verify_or_raise``: 400 ``recaptcha_failed``
when Google says no; through when Google cannot be asked, ``LIVE["recaptcha"]["fail_open_on_unavailable"]``). Only at
the door: the assistant reaches the same operation without a page, and the reads are never checked (the chat page reads
its conversation every 10 seconds and brings each photo as soon as it is on screen). The page of a send gets the site key and the actions in its ``public-door`` block,
and a policy that admits Google's scripts; every other page, and everything while reCAPTCHA is off, nothing of Google.
"""

import copy

from django.conf import settings
from django.http import HttpRequest, HttpResponse
from live import recaptcha
from live.operations import Operation, registry
from ninja import Field, Schema
from pydantic.json_schema import SkipJsonSchema

from base.throttle import client_address


class RecaptchaIn(Schema):
    # Out of the OpenAPI, the assistant's tools and what the operation is handed on: only the page's script sends it.
    recaptcha_token: SkipJsonSchema[object] = Field("", exclude=True, description="Google's token of this send.")


def action(op: Operation) -> str:
    """The reCAPTCHA action of ``op``: its name as Google takes one (letters, digits, ``_`` and ``/``)."""
    return op.name.replace(".", "_")


def verify(request: HttpRequest, op: Operation, data: Schema) -> None:
    """Google's verdict on a send that came in by the door; nothing to ask for any other call."""
    if isinstance(data, RecaptchaIn):
        recaptcha.verify_or_raise(_as_seen(request), data.recaptcha_token, action(op))


def _as_seen(request: HttpRequest) -> HttpRequest:
    """``request`` with the visitor's address as the load balancer saw it: Daphne puts the first ``X-Forwarded-For``
    entry, which the visitor writes, in ``REMOTE_ADDR``, and Google is told that address."""
    seen = copy.copy(request)
    seen.META = {**request.META, "REMOTE_ADDR": client_address(request)}
    return seen


def page_block(permission: str) -> dict:
    """What the page whose calls ask ``permission`` needs to send: the site key and the action of each of its sends.
    Empty while reCAPTCHA is off, and for a page that only reads."""
    if not recaptcha.is_enabled():
        return {}
    actions = {
        name: action(op)
        for name, op in registry.items()
        if op.permission == permission and issubclass(op.input, RecaptchaIn)
    }
    return {"site_key": recaptcha.site_key(), "actions": actions} if actions else {}


def admit_google(response: HttpResponse) -> HttpResponse:
    """``response`` under the hub's policy plus what Google's scripts need, for a page that sends."""
    response._csp_config = recaptcha.with_recaptcha(settings.SECURE_CSP)
    return response
