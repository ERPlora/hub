"""``/auth/entry``: an entry held back because it would sign another device of the business out, its plan covering no
more devices at a time (``base.entry_hold``, BASE-F57).

``GET`` says whether an entry is held and, if so, which devices it would sign out, what each of them does for the apps
(Printing: the printers it prints on) and how many devices the plan covers; ``POST`` enters anyway, as the entry would
have; ``DELETE`` leaves it and signs nobody out. A Django view like the PIN pad's, because it opens a session (``login``
needs the request): JSON in and out, behind Django's CSRF check (the SPA's ``X-CSRFToken``).
"""

from django.http import Http404, HttpRequest, HttpResponse, JsonResponse
from django.utils.translation import gettext
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods
from live.context import Scope

from base import device_duties, entry_hold, queries, saas_store
from base.auth_views import account_landing, enter_on_device, refused, with_device, with_language
from base.operations import HostScopeResolver
from base.services import sessions

NOT_HELD = "base.entry_not_held"


@require_http_methods(["GET", "POST", "DELETE"])
@never_cache
def auth_entry(request: HttpRequest) -> HttpResponse:
    if getattr(request, "platform_host", False):
        raise Http404("The platform host holds no entry of a business.")
    slug = HostScopeResolver().resolve(request).key
    if request.method == "DELETE":
        entry_hold.leave(request)
        return JsonResponse({})
    if request.method == "GET":
        held = entry_hold.held(request, slug) is not None
        return JsonResponse({"held": True, **_signs_out(request, slug)} if held else {"held": False})
    entry = entry_hold.take(request, slug)
    if entry is None:
        return _not_held()
    if entry["kind"] == entry_hold.ACCOUNT:
        return _with_the_account(request, slug, entry)
    return _on_the_device(request, slug, entry)


def _signs_out(request: HttpRequest, slug: str) -> dict:
    devices = queries.devices.left_out_by_an_entry(slug, queries.devices.device_of(request))
    duties = device_duties.duties_of(slug, [device.pk for device in devices])
    last_user = queries.devices.last_users(Scope("host", slug), devices)
    return {
        "covered": queries.devices.device_cap(slug),
        "devices": [
            {"name": d.name, "agent": d.agent, "last_user": last_user[d.pk], "duties": duties.get(d.pk, [])}
            for d in devices
        ],
        "plan_url": saas_store.plans_url(slug),
    }


def _with_the_account(request: HttpRequest, slug: str, entry: dict) -> HttpResponse:
    """The account's session with the role the person has in the business now (``entry_hold.account_person``)."""
    user = entry_hold.account_person(slug, entry)
    if user is None:
        return _cannot_enter()
    try:
        sessions.open_session_from_saas(request, user, slug)
    except sessions.InactiveUser:
        return _cannot_enter()
    landing, language = account_landing(request, user, slug, entry["next"])
    return with_device(request, with_language(JsonResponse({"next": landing}), language))


def _on_the_device(request: HttpRequest, slug: str, entry: dict) -> HttpResponse:
    """The PIN's or the badge's session, on the device it was held on, if its person is still of the business."""
    device = queries.devices.device_of(request)
    person = queries.access.team_member(slug, entry["username"])
    if device is None or str(device.pk) != entry["device"] or person is None:
        return _not_held()
    return enter_on_device(request, person, device, entry["credential"], entry["next"])


def _cannot_enter() -> JsonResponse:
    return refused(403, "base.user_inactive", gettext("This account can no longer enter this business."))


def _not_held() -> JsonResponse:
    return refused(404, NOT_HELD, gettext("There is no entry waiting here any more: enter again."))
