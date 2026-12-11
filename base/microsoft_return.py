"""The one return of the sign-in with Microsoft: ``/auth/microsoft/callback`` on the platform host, the single address
every environment registers at Microsoft (it takes no wildcards, and at most 100 fixed addresses).

The business that starts a sign-in signs a ``state`` (:func:`sign_state`): its slug and a fresh reference of the
attempt, for ten minutes, with a salt of its own. The return only checks that signature and its age, looks the slug up
in the registry and sends Microsoft's answer on to that business's own host, built from the registered slug and the
domain setting, to a fixed path, with only Microsoft's parameters, renamed and cut to their length: nothing of the
request decides where it goes, so it is no open redirect. A state not signed here goes nowhere: a page says the sign-in
expired. The administrator's approval (Microsoft's ``adminconsent``, which brings back no state of ours) comes back
to a page that says the business's people can sign in now. Neither page needs the request's database nor runs a script.
"""

import secrets
from urllib.parse import urlencode

from django.conf import settings
from django.core import signing
from django.http import Http404, HttpRequest, HttpResponse, HttpResponseBadRequest, HttpResponseRedirect
from django.template.loader import render_to_string
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_safe

from base import registry

CALLBACK_PATH = "/auth/microsoft/callback"
STATE_SALT = "erplora.microsoft-sign-in.v1"
STATE_MAX_AGE = 600
#: Where a business takes Microsoft's answer: the email inbox's settings.
RETURN_PATH = "/email_inbox/settings"
#: Microsoft's parameters that go on, with their longest length; each goes as ``microsoft_<name>``.
LIMITS = {"state": 1024, "code": 4096, "error": 128, "error_description": 2048}
EXPIRED_TEMPLATE = "base/microsoft_expired.html"
APPROVED_TEMPLATE = "base/microsoft_approved.html"


def _port(request: HttpRequest) -> str:
    """``:<port>`` of the host the request came to, as the browser wrote it; nothing on the default one."""
    _name, colon, port = request.get_host().rpartition(":")
    return f":{port}" if colon and port.isdigit() else ""


def redirect_uri(request: HttpRequest) -> str:
    """The return registered at Microsoft, on the scheme and port ``request`` (a business's) came on."""
    host = f"{settings.PLATFORM_HOST_LABEL}.{settings.HUB_BASE_DOMAIN}"
    return f"{request.scheme}://{host}{_port(request)}{CALLBACK_PATH}"


def sign_state(slug: str) -> tuple[str, str]:
    """The ``state`` of a sign-in started by the business ``slug``, and the reference of the attempt it carries."""
    nonce = secrets.token_urlsafe(24)
    return signing.dumps({"hub": slug, "nonce": nonce}, salt=STATE_SALT), nonce


def read_state(state: str) -> dict | None:
    """``{"hub", "nonce"}`` of a state signed here in the last ten minutes; else ``None``."""
    try:
        payload = signing.loads(state, salt=STATE_SALT, max_age=STATE_MAX_AGE)
    except signing.BadSignature:
        return None
    if not isinstance(payload, dict) or not isinstance(payload.get("hub"), str) or not isinstance(payload.get("nonce"), str):
        return None
    return payload


def _page(template: str, response_class=HttpResponse) -> HttpResponse:
    response = response_class(render_to_string(template))
    response["Referrer-Policy"] = "no-referrer"
    return response


def _forward(request: HttpRequest, slug: str) -> HttpResponseRedirect:
    sent = {
        f"microsoft_{name}": request.GET[name][:limit] for name, limit in LIMITS.items() if request.GET.get(name)
    }
    target = f"{request.scheme}://{slug}.{settings.HUB_BASE_DOMAIN}{_port(request)}{RETURN_PATH}?{urlencode(sent)}"
    response = HttpResponseRedirect(target)
    response["Referrer-Policy"] = "no-referrer"
    return response


@require_safe
@never_cache
def microsoft_callback(request: HttpRequest) -> HttpResponse:
    if not getattr(request, "platform_host", False):
        raise Http404("The sign-in with Microsoft returns only to the platform host.")
    if request.GET.get("admin_consent", "").lower() == "true":
        return _page(APPROVED_TEMPLATE)
    payload = read_state(request.GET.get("state", ""))
    hub = registry.hub_by_slug(payload["hub"]) if payload else None
    if hub is None:
        return _page(EXPIRED_TEMPLATE, HttpResponseBadRequest)
    return _forward(request, hub.slug)
