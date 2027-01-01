"""The devices of the business: the one in use, the list and one device (``base.device.*``)."""

import datetime as dt
from typing import Any

from django.db.models import Max, QuerySet
from django.http import HttpRequest
from django.utils import timezone
from django.utils.translation import gettext
from live.context import OperationContext, Scope
from live.errors import NotFound
from live.operations import AI, INTERNAL, operation

from base import access, meter
from base.models import Hub
from base.models.sessions import SessionOwner
from base.models.access import TrustedDevice
from base.permissions import ADMINISTER_HUB, VIEW_HOME
from base.queries.people import team_names, without_address
from base.schemas.devices import (
    DeviceByIdIn,
    DeviceCurrentIn,
    DeviceCurrentOut,
    DeviceListIn,
    DeviceListOut,
    DeviceOut,
    DevicePruneIn,
    DeviceRemovalOut,
    DeviceUnusedOut,
)


def device_of(request: HttpRequest | None, *, for_update: bool = False) -> TrustedDevice | None:
    """The hub's device this browser's cookie names, or ``None`` (no request or cookie, or a device the hub does not
    know: never one in which nobody entered with an account, nor one that was removed)."""
    token = request.COOKIES.get(access.DEVICE_COOKIE, "") if request is not None else ""
    if not token:
        return None
    devices = TrustedDevice.objects.select_for_update() if for_update else TrustedDevice.objects
    return devices.filter(token_digest=access.token_digest(token)).first()


def was_removed(request: HttpRequest) -> bool:
    """Whether this browser was a device of the hub and is not any more: it still brings the cookie of a device the
    hub no longer knows. An entry with the account makes it a new one, with a new cookie."""
    return bool(request.COOKIES.get(access.DEVICE_COOKIE)) and device_of(request) is None


def device_of_entry(request: HttpRequest) -> TrustedDevice | None:
    """The device an entry of this request was made on: the token it just left (a new device's) or the cookie's."""
    token = getattr(request, access.DEVICE_TOKEN_ATTR, None)
    if token:
        return TrustedDevice.objects.filter(token_digest=access.token_digest(token)).first()
    return device_of(request)


def device_cap(slug: str) -> int | None:
    """How many devices at a time the business's plan covers (``plan.max_devices`` of the SaaS's photo), or ``None``
    when it sets no cap (0 or none)."""
    hub = Hub.objects.filter(slug=slug).first()
    plan = (hub.state or {}).get("plan") if hub is not None and isinstance(hub.state, dict) else None
    cap = plan.get("max_devices") if isinstance(plan, dict) else None
    return cap if isinstance(cap, int) and cap >= 1 else None


def sessions_past_the_cap(slug: str, device_id) -> QuerySet[SessionOwner]:
    """The live sessions on this host that an entry on the device ``device_id`` ends to keep within the plan's cap
    (``None``: a browser the hub does not know yet): those of every other device past the ``cap - 1`` most recently
    entered. A session with no device (from before the rule) never counts as a kept one; ERPlora's support's is no
    device of the business and stays. None without a cap."""
    cap = device_cap(slug)
    if cap is None:
        return SessionOwner.objects.none()
    others = SessionOwner.objects.filter(host=slug, session__expire_date__gt=timezone.now()).exclude(
        credential=SessionOwner.Credential.SUPPORT
    )
    if device_id is not None:
        others = others.exclude(device_id=device_id)
    latest = (
        others.exclude(device_id=None).values("device_id").annotate(opened=Max("created_at")).order_by("-opened")
    )
    kept = [row["device_id"] for row in latest[: cap - 1]]
    return others.exclude(device_id__in=kept) if kept else others


def left_out_by_an_entry(slug: str, device: TrustedDevice | None) -> list[TrustedDevice]:
    """The hub's devices an entry on ``device`` would sign out (:func:`sessions_past_the_cap`), the one entered on
    longest ago first."""
    ending = sessions_past_the_cap(slug, device.pk if device is not None else None).exclude(device_id=None)
    return list(TrustedDevice.objects.filter(pk__in=set(ending.values_list("device_id", flat=True))).order_by("last_entry_at"))


def ended_by_the_device_limit():
    """The ids of the hub's devices whose sessions another device's entry ended, because the plan covers no more
    devices at a time, and that nobody has entered on since: they do nothing until someone enters on them again."""
    return TrustedDevice.objects.filter(ended_reason=TrustedDevice.EndedReason.DEVICE_LIMIT).values_list("pk", flat=True)


@operation(
    "base.device.current",
    kind="query",
    permission=VIEW_HOME,
    input=DeviceCurrentIn,
    output=DeviceCurrentOut,
    ai=AI(
        description="Says whether the device the person is using is shared (a till: PIN, a shift) or personal.",
        asks={
            "en": ("is this a shared device?", "what mode is this device in?", "does this device ask for a PIN?"),
            "es": ("¿este aparato es de uso compartido?", "¿este dispositivo pide PIN?"),
        },
    ),
)
def device_current(ctx: OperationContext, data: DeviceCurrentIn) -> dict[str, Any]:
    """The mode of the browser that asks, shared or personal, who chose it and whether the hub knows this device
    (someone entered with an account from it).

    An unknown device reads as shared, the strict mode. Its mode is changed with base.device.mode_set."""
    device = device_of(ctx.request)
    if device is None:
        return {"known": False, "mode": access.SHARED, "mode_set_by": "", "mode_set_at": None}
    return {"known": True, "mode": device.mode, "mode_set_by": device.mode_set_by, "mode_set_at": device.mode_set_at}


@operation(
    "base.device.list",
    kind="query",
    permission=ADMINISTER_HUB,
    input=DeviceListIn,
    output=DeviceListOut,
    ai=AI(
        description=(
            "Lists the devices someone entered this hub from: name, browser, shared or personal, whether someone is "
            "using it right now or when it was last used, until when its session stays open, who entered last and "
            "when, and which ones nobody used in 30 days."
        ),
        asks={
            "en": (
                "which devices are signed in to the business?",
                "list the tablets and computers",
                "which devices haven't been used in a month?",
            ),
            "es": ("lista las tablets y ordenadores del negocio", "¿qué aparatos llevan un mes sin usarse?"),
        },
    ),
)
def device_list(ctx: OperationContext, data: DeviceListIn) -> dict[str, Any]:
    """The business's devices, the last used first. Each with its name, browser, mode, whether it has a session open,
    who entered last and whether nobody used it in 30 days.

    Never a device's token, which is its proof. Also how many unused ones base.device.prune would remove."""
    rows = sorted(_device_rows(ctx, list(TrustedDevice.objects.all())), key=lambda row: row["last_used_at"], reverse=True)
    return {"devices": rows, "unused": sum(row["unused"] for row in rows)}


@operation(
    "base.device.detail",
    kind="query",
    permission=ADMINISTER_HUB,
    input=DeviceByIdIn,
    output=DeviceOut,
    ai=AI(
        description=(
            "Reads one device someone entered this hub from, by its id, as the devices list shows it: its name first."
        ),
        asks={
            "en": ("show me the kitchen tablet's details", "who used the bar device last?"),
            "es": (
                "¿quién entró el último en el dispositivo de la barra?",
                "¿quién usó por última vez el ordenador de la oficina?",
            ),
        },
    ),
)
def device_detail(ctx: OperationContext, data: DeviceByIdIn) -> dict[str, Any]:
    """One device of the business by its id, as the list of devices shows it."""
    return _device_rows(ctx, [_registered(data.id)])[0]


@operation(
    "base.device.removal",
    kind="query",
    permission=ADMINISTER_HUB,
    input=DeviceByIdIn,
    output=DeviceRemovalOut,
    ai=INTERNAL,  # What «Remove this device» will do, on its assistant card.
)
def device_removal(ctx: OperationContext, data: DeviceByIdIn) -> dict[str, Any]:
    """When the device was last used, as «Devices» says it, and, for the one in hand, what «Devices» warns before
    removing it."""
    [row] = _device_rows(ctx, [_registered(data.id)])
    yours = ""
    if row["current"]:
        # Translators: it follows «It is the device you are using:» on the same line.
        yours = gettext("removing it will close your session and you will have to enter again.")
    return {"last_used_at": row["last_used_at"], "yours": yours}


def _registered(device_id) -> TrustedDevice:
    device = TrustedDevice.objects.filter(pk=device_id).first()
    if device is None:
        raise NotFound(gettext("That device is no longer registered here. Refresh the list."))
    return device


def _device_rows(ctx: OperationContext, devices: list[TrustedDevice]) -> list[dict[str, Any]]:
    """``devices`` as «Devices» lists them: until when each has a session open, when it was last used and whether that
    is now (:func:`_last_used`)."""
    now = timezone.now()
    here = device_of(ctx.request)
    last_user = last_users(ctx.scope, devices)
    open_here = (
        SessionOwner.objects.filter(host=ctx.scope.key, device_id__in=[d.pk for d in devices], session__expire_date__gt=now)
        .values("device_id")
        .annotate(until=Max("session__expire_date"), seen=Max("last_seen_at"))
        .values_list("device_id", "until", "seen")
    )
    sessions = {device_id: (until, seen) for device_id, until, seen in open_here}
    rows = []
    for device in devices:
        current = here is not None and device.pk == here.pk
        until, seen = sessions.get(device.pk, (None, None))
        last_used = _last_used(device, now if current else seen)
        rows.append(
            {
                "id": device.pk,
                "name": device.name,
                "agent": device.agent,
                "label": _label(device, here),
                "mode": device.mode,
                "current": current,
                "in_use": until is not None and last_used >= now - meter.ACTIVE_NOW,
                "session_until": until,
                "last_used_at": last_used,
                "last_entry_at": device.last_entry_at,
                "last_user": last_user[device.pk],
                "created_at": device.created_at,
                "unused": _unused(device, here, now),
            }
        )
    return rows


def _last_used(device: TrustedDevice, seen: dt.datetime | None) -> dt.datetime:
    """When ``device`` was last used: the last activity of its open sessions here (``seen``, ``base.meter``), or its
    last entry when that came later or nothing was noted."""
    return device.last_entry_at if seen is None else max(device.last_entry_at, seen)


def last_users(scope: Scope, devices: list[TrustedDevice]) -> dict[Any, str]:
    """Who entered last on each of ``devices``, by the name the team knows them by now (``team_names``), not the one
    they had when they entered."""
    names = team_names({device.last_username for device in devices})
    return {device.pk: names.get(device.last_username) or without_address(device.last_user_label) for device in devices}


def _label(device: TrustedDevice, here: TrustedDevice | None) -> str:
    """A device without a name reads the same as any other of its browser («Chrome · Linux»): the one in hand is
    marked as Devices marks it."""
    if device.name or not device.agent:
        return device.name
    in_hand = here is not None and device.pk == here.pk
    return f"{device.agent} · {gettext('The one you are using')}" if in_hand else device.agent


def _unused(device: TrustedDevice, here: TrustedDevice | None, now) -> bool:
    return (here is None or device.pk != here.pk) and device.last_entry_at < now - access.UNUSED_AFTER


def unused_devices(here: TrustedDevice | None):
    """The devices «Remove the unused» removes: nobody entered on them in 30 days, never the one in hand."""
    old = TrustedDevice.objects.filter(last_entry_at__lt=timezone.now() - access.UNUSED_AFTER)
    return old.exclude(pk=here.pk) if here is not None else old


@operation(
    "base.device.unused",
    kind="query",
    permission=ADMINISTER_HUB,
    input=DevicePruneIn,
    output=DeviceUnusedOut,
    ai=INTERNAL,  # What «Remove the unused» will remove, on its assistant card.
)
def device_unused(ctx: OperationContext, data: DevicePruneIn) -> dict[str, Any]:
    """The devices «Remove the unused» would remove now; with none, there is nothing to confirm."""
    ids = list(unused_devices(device_of(ctx.request)).order_by("-last_entry_at").values_list("pk", flat=True))
    if not ids:
        raise NotFound(
            gettext("No device has gone 30 days without being used, so there is nothing to remove."),
            code="base.no_unused_devices",
        )
    return {"count": len(ids), "devices": ids}
