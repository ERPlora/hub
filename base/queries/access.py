"""The way in to a hub: the business's access settings, the PIN door and its faces, and how this session was opened."""

from typing import Any
from uuid import UUID

from django.contrib.auth.hashers import check_password
from django.http import HttpRequest
from live.context import OperationContext
from live.operations import AI, INTERNAL, operation

from base import access, saas_store
from base.models.access import AccessSettings, Credential
from base.models import Hub, Membership
from base.models.sessions import SessionOwner
from base.permissions import ADMINISTER_HUB, VIEW_HOME
from base.schemas.access import (
    AccessDoorIn,
    AccessDoorOut,
    AccessSettingsIn,
    AccessSettingsOut,
    SessionIdleIn,
    SessionIdleOut,
)
from base.throttle import client_key

from .devices import device_of
from .people import faces_of


# ── The way in: devices, PIN, badge, the business's dial and the person's profile ────────────────────────────────


def access_settings() -> AccessSettings:
    """How the business asks who is at the till: its row, or the factory values (an unsaved row) without one. A
    stored value this build does not understand reads as the factory one, never as «not asking» (``base.access``)."""
    row = AccessSettings.objects.first() or AccessSettings()
    row.pin_policy = access.policy_or_default(row.pin_policy)
    row.pin_inactivity_minutes = access.inactivity_or_default(row.pin_inactivity_minutes)
    row.pin_length = access.pin_length_or_default(row.pin_length)
    return row


def pin_people(slug: str, *, exclude: str = "") -> list[tuple[Credential, Any]]:
    """The active people of ``slug`` with a PIN, with their user (but ``exclude``, a username); in no order.

    Two reads, never a join: who is a member is control's (``Membership``) and the PINs are the hub's."""
    users = {
        membership.user.get_username(): membership.user
        for membership in Membership.objects.team(slug).select_related("user")
    }
    users.pop(exclude, None)
    credentials = Credential.objects.filter(username__in=list(users)).exclude(pin_hash="")
    return [(credential, users[credential.username]) for credential in credentials]


def pin_owner(slug: str, person: str, pin: str) -> Any | None:
    """The active person of ``slug`` whose way in is ``person`` and whose PIN is ``pin``; else ``None``, whatever
    failed (an unknown id, another hub's person, a deactivated one, no PIN, a wrong one: the door says the same)."""
    try:
        person_id = UUID(person)
    except (TypeError, ValueError):
        return None
    credential = Credential.objects.filter(pk=person_id).exclude(pin_hash="").first()
    if credential is None:
        return None
    person = team_member(slug, credential.username)
    if person is None or not check_password(pin, credential.pin_hash):
        return None
    return person


def team_member(slug: str, username: str) -> Any | None:
    """The active person of ``slug`` with ``username``, else ``None`` (another hub's, one who left or a deactivated
    one)."""
    membership = Membership.objects.team(slug).filter(user__username=username).select_related("user").first()
    return membership.user if membership is not None else None


def photo_roles(slug: str) -> tuple[int, dict[str, str] | None]:
    """The version of the last photo of ``slug`` erplora.com sent and the role it gives each of the business's people,
    by their account on erplora.com; ``None`` when the photo lists nobody, so it says nothing of them."""
    hub = Hub.objects.filter(slug=slug).only("state", "state_version").first()
    if hub is None:
        return 0, None
    members = hub.state.get("members") if isinstance(hub.state, dict) else None
    if not isinstance(members, list):
        return hub.state_version, None
    return hub.state_version, {str(member["user_id"]): member["role"] for member in members}


def pin_door_open(request: HttpRequest, slug: str) -> bool:
    """Whether this browser enters ``slug`` by the PIN pad: a shared device of the hub, a business that asks, and
    somebody of it with a PIN to choose."""
    device = device_of(request)
    return device is not None and _enters_by_pin(device.mode, slug)


def is_till(request: HttpRequest, slug: str) -> bool:
    """Whether this browser is a till of ``slug``: it enters by the PIN pad, or will once its first entry with an
    account makes it a device of the hub, which is born shared."""
    device = device_of(request)
    return _enters_by_pin(device.mode if device is not None else access.SHARED, slug)


def _enters_by_pin(mode: str, slug: str) -> bool:
    return access.pin_offered(mode, access_settings().pin_policy) and bool(pin_people(slug))


@operation(
    "base.access.door",
    kind="query",
    permission=None,
    input=AccessDoorIn,
    output=AccessDoorOut,
    ai={
        "description": "Not an assistant tool (what the browser of a till shows by itself, before anyone is in): the "
        "people who can enter with a PIN on this shared device, by name and initials, and how many digits each PIN has."
    },
)
def access_door(ctx: OperationContext, data: AccessDoorIn) -> dict[str, Any]:
    """The people who can enter by PIN on the shared device that asks, by name and initials, with each PIN's length;
    empty where no PIN pad is offered.

    What the PIN screen of a till shows before anyone is in, so it needs no session. Someone the PIN would not let in,
    and an address that tried too many wrong PINs (with the seconds it still waits), get the same answer with nobody in
    it. Each PIN's length is the one it was chosen with, even after the business changes the length for new PINs."""
    return _door(ctx)


@operation(
    "base.access.faces",
    kind="query",
    permission=VIEW_HOME,
    input=AccessDoorIn,
    output=AccessDoorOut,
    ai={
        "description": "Not an assistant tool (the «Switch user» grid of the till in hand, followed live): the people "
        "who can enter with a PIN on this device, by name and initials."
    },
)
def access_faces(ctx: OperationContext, data: AccessDoorIn) -> dict[str, Any]:
    """The door's grid for a session: «Switch user», live, so a new PIN shows up and a person removed
    leaves without reloading the till."""
    return _door(ctx)


def _door(ctx: OperationContext) -> dict[str, Any]:
    settings = access_settings()
    device = device_of(ctx.request)
    offered = device is not None and access.pin_offered(device.mode, settings.pin_policy)
    wait = access.PIN_ADDRESS_LIMIT.wait(ctx.scope.key, client_key(ctx.request)) if offered else 0
    faces = [] if not offered or wait else faces_of(ctx.scope, pin_people(ctx.scope.key))
    return {
        "pin": offered and (bool(faces) or wait > 0),
        "people": faces,
        "wait": wait,
        # «Upgrade plan» to a browser nobody is signed in on: erplora.com's plans, never this hub's id.
        "plan_url": saas_store.plans_url(ctx.scope.key),
    }


def pin_length_of(user) -> int | None:
    """How many digits the PIN of ``user`` has; ``None`` without one."""
    credentials = Credential.objects.filter(username=user.get_username()).exclude(pin_hash="")
    return credentials.values_list("pin_length", flat=True).first()


def has_pin(user) -> bool:
    return pin_length_of(user) is not None


@operation(
    "base.access.settings",
    kind="query",
    permission=VIEW_HOME,
    input=AccessSettingsIn,
    output=AccessSettingsOut,
    ai=AI(
        description=(
            "Reads how the business asks who is at the till, as the PIN pad card of Settings › General shows it: "
            "showing the PIN pad is off when pin_policy is never; asking again after inactivity is "
            "pin_inactivity_minutes min when pin_policy is always, and until signing out when it is per_shift (its "
            "minutes then do not count); and how many digits a PIN has. With the PIN pad on, each person enters with "
            "their own PIN and every sale carries their name. Say it to the person as that card does, in their "
            "language."
        ),
        asks={
            "en": (
                "how many digits is the PIN?",
                "does the till ask for the PIN again after a while?",
                "when does the screen lock and ask who's there?",
            ),
            "es": (
                "¿cada cuánto pide el PIN la caja?",
                "¿se bloquea la caja si nadie la toca?",
                "¿el PIN es de 4 o de 6 cifras?",
            ),
        },
    ),
)
def access_settings_get(ctx: OperationContext, data: AccessSettingsIn) -> dict[str, Any]:
    """How the business asks who is at the till: when the PIN pad asks, after how many minutes without use it asks again
    and how many digits a PIN has.

    Readable by anyone of the business; only who runs it may change them, with base.access.settings_update."""
    row = access_settings()
    return {
        "pin_policy": row.pin_policy,
        "pin_inactivity_minutes": row.pin_inactivity_minutes,
        "pin_length": row.pin_length,
        "can_change": ctx.has(ADMINISTER_HUB),
    }


def shell_access(request: HttpRequest, slug: str) -> dict[str, Any]:
    """What the shell needs of this session's way in (``hub-home``'s ``access``, ``base.spa``): how it was opened,
    whether «Switch user» is offered (a shared device of the hub of a business that asks, with somebody on
    its grid), after how many idle minutes it locks when the business always asks on such a device, and a digest of the
    session's key, by which a tab knows that another one of the browser opened somebody else's."""
    credential = (
        SessionOwner.objects.filter(session_id=request.session.session_key).values_list("credential", flat=True).first()
        or SessionOwner.Credential.ACCOUNT
    )
    session = access.token_digest(request.session.session_key)
    return {"credential": credential, "session": session, **_way_in(request, slug)}


# Not an assistant tool: what an open till follows to offer «Switch user» and to arm its idle lock again.
@operation("base.session.idle", kind="query", permission=VIEW_HOME, input=SessionIdleIn, output=SessionIdleOut, ai=INTERNAL)
def session_idle(ctx: OperationContext, data: SessionIdleIn) -> dict[str, Any]:
    """``shell_access``'s ``switch_user`` and ``idle_minutes`` for the device that asks, followed live: when somebody
    of the business chooses a PIN or loses theirs, people come or go, the business changes its PIN pad, or this device
    stops being a shared one, a till already open offers «Switch user» and counts with the new minutes without
    reloading. The Home's permission, which every role of the business holds: a live query needs one."""
    return _way_in(ctx.request, ctx.scope.key)


def _way_in(request: HttpRequest | None, slug: str) -> dict[str, Any]:
    settings = access_settings()
    offered = _pin_offered_here(request, settings)
    return {"switch_user": offered and bool(pin_people(slug)), "idle_minutes": _idle_minutes(offered, settings)}


def _pin_offered_here(request: HttpRequest | None, settings: AccessSettings) -> bool:
    device = device_of(request)
    return device is not None and access.pin_offered(device.mode, settings.pin_policy)


def _idle_minutes(offered: bool, settings: AccessSettings) -> int | None:
    """Only a till that offers the PIN pad, of a business that always asks, closes its session when nobody uses it."""
    return settings.pin_inactivity_minutes if offered and settings.pin_policy == access.ALWAYS else None
