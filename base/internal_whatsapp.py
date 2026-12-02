"""``/internal/whatsapp/*`` are erplora.com's WhatsApp doors (``apps/whatsapp_inbox/WORKBOOK.md``, «Contrato con el
SaaS», doors 1–3), signed as the rest of ``/internal`` (``base.internal``): ``POST …/inbound`` →
``whatsapp_inbox.message.receive`` (200 ``{id, conversation_id, created}``), ``POST …/status`` → ``whatsapp_inbox.message.update_status`` (200 ``{updated, status}``) and ``PUT …/channel`` →
``whatsapp_inbox.channel.sync`` (200 ``{applied, version}``). Each runs on the business its body names
(``base.internal_business``), where the app off is 404 ``app_inactive``: erplora.com keeps the message and tries again.
"""

from django.http import HttpRequest, HttpResponse
from django.views.decorators.http import require_http_methods
from live.context import Scope

from base import apps_on, services
from base.internal import internal_view, refuse
from base.internal_business import business_call


def _app_off(scope: Scope) -> HttpResponse | None:
    """Which apps are on is the business's (its database): asked inside it, as the photo asks it."""
    if services.photo.WHATSAPP_APP in apps_on.active_apps(scope):
        return None
    return refuse(404, "app_inactive", "WhatsApp is not on in this business.")


def _whatsapp_call(request: HttpRequest, name: str) -> HttpResponse:
    """Runs ``name`` as the system on the business the body names, once its host opens and the app is on."""
    return business_call(request, name, refused_by=_app_off)


@internal_view
@require_http_methods(["POST"])
def whatsapp_inbound(request: HttpRequest) -> HttpResponse:
    """``POST /internal/whatsapp/inbound``: a customer's message, or the owner's reply from the phone; once per id."""
    return _whatsapp_call(request, "whatsapp_inbox.message.receive")


@internal_view
@require_http_methods(["POST"])
def whatsapp_status(request: HttpRequest) -> HttpResponse:
    """``POST /internal/whatsapp/status``: Meta's status of a message the business sent."""
    return _whatsapp_call(request, "whatsapp_inbox.message.update_status")


@internal_view
@require_http_methods(["PUT"])
def whatsapp_channel(request: HttpRequest) -> HttpResponse:
    """``PUT /internal/whatsapp/channel``: the number's state, its month and its templates; an older version is ignored."""
    return _whatsapp_call(request, "whatsapp_inbox.channel.sync")
