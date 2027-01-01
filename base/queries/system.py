"""System's reads: the hub's status, its log of events between apps and the failed events."""

from typing import Any

from django.conf import settings
from django.utils import translation
from django.utils.translation import gettext, ngettext, pgettext
from live.context import OperationContext
from live.errors import NotFound
from live.models import OutboxEvent
from live.operations import operation

from base import event_words, system
from base.list_search import matching
from base.apps_on import active_apps
from base.models.relay import EventDelivery
from base.permissions import ADMINISTER_HUB
from base.schemas.failed_events import FailedEventIn, FailedEventListIn, FailedEventListOut, FailedEventOut
from base.schemas.system import EventListIn, EventListOut, SystemStatusIn, SystemStatusOut


# ── System ─────────────────────────────────────────────────────────────────────────────────────────────────────
# The hub's status, its log and the failed events, for who runs the business only (an error may carry a customer's
# tax id and name). One hub never sees another's.

#: How many of the last events between apps System › Logs shows: the old hub's.
EVENT_LOG_SIZE = 50
#: How much of a failed event's last error the list carries: its start tells it, and the page stays light.
FAILED_EVENT_ERROR_LENGTH = 300


@operation(
    "base.system.status",
    kind="query",
    permission=ADMINISTER_HUB,
    input=SystemStatusIn,
    output=SystemStatusOut,
)
def system_status(ctx: OperationContext, data: SystemStatusIn) -> dict:
    """The release the business's Hub runs (its commit, short) and when it was published; never made up when not known.
    The Hub updates itself: nobody installs anything."""
    return {"version": system.version(settings.APP_VERSION), "released_at": system.released_at(settings.APP_RELEASED_AT)}


@operation(
    "base.event.list",
    kind="query",
    permission=ADMINISTER_HUB,
    input=EventListIn,
    output=EventListOut,
)
def event_list(ctx: OperationContext, data: EventListIn) -> dict:
    """The business's last 50 events between apps, newest first, with how their deliveries went; never their content.

    Filtered by a text and by level (info, warning or error). The deliveries given up on are listed by
    base.failed_event.list, where they can be resent or discarded."""
    with translation.override(ctx.language):
        recent = list(
            OutboxEvent.objects.filter(scope_kind=ctx.scope.kind).order_by("-created_at", "-id")[:EVENT_LOG_SIZE]
        )
        deliveries: dict[Any, list[EventDelivery]] = {}
        for delivery in EventDelivery.objects.filter(event_id__in=[event.pk for event in recent]).order_by(
            "app_label"
        ):
            deliveries.setdefault(delivery.event_id, []).append(delivery)
        entries = [_log_entry(event, deliveries.get(event.pk, []), ctx.language) for event in recent]
        kept = [entry for entry in entries if data.level in (None, entry["level"])]
        return {"entries": matching(kept, data.search, ("label", "name", "app_name", "detail"))}


def _log_entry(event: OutboxEvent, deliveries: list[EventDelivery], language: str) -> dict:
    app = event.name.split(".", 1)[0]
    if not deliveries:
        detail = gettext("No app listens to it.") if event.delivered_at else gettext("Waiting to be handed to the apps.")
        return _entry(event, app, "info", detail, language)
    statuses = {delivery.status for delivery in deliveries}
    if EventDelivery.Status.DEAD in statuses:
        level = "error"
    elif any(delivery.status == EventDelivery.Status.PENDING and delivery.attempts for delivery in deliveries):
        level = "warning"
    else:
        level = "info"
    return _entry(event, app, level, " ".join(_delivery_detail(delivery) for delivery in deliveries), language)


def _entry(event: OutboxEvent, app: str, level: str, detail: str, language: str) -> dict:
    return {
        "id": event.pk,
        "at": event.created_at,
        "level": level,
        "label": event_words.said(event.name, language),
        "name": event.name,
        "app": app,
        "app_name": system.app_name(app),
        "detail": detail,
    }


def _delivery_detail(delivery: EventDelivery) -> str:
    """What happened to one app's delivery; the error itself stays in Failed events."""
    app = system.app_name(delivery.app_label)
    if delivery.status == EventDelivery.Status.DELIVERED:
        return gettext("Delivered to %(app)s.") % {"app": app}
    if delivery.status == EventDelivery.Status.DEAD:
        return gettext("%(app)s could not take it: it is in Failed events.") % {"app": app}
    if delivery.status == EventDelivery.Status.DISCARDED:
        return gettext("Discarded for %(app)s.") % {"app": app}
    if delivery.attempts:
        return ngettext(
            "%(app)s failed %(count)d time; it is retried by itself.",
            "%(app)s failed %(count)d times; it is retried by itself.",
            delivery.attempts,
        ) % {"app": app, "count": delivery.attempts}
    return gettext("Waiting for %(app)s.") % {"app": app}


@operation(
    "base.failed_event.list",
    kind="query",
    permission=ADMINISTER_HUB,
    input=FailedEventListIn,
    output=FailedEventListOut,
)
def failed_event_list(ctx: OperationContext, data: FailedEventListIn) -> dict:
    """A page of the deliveries of events between apps that were given up on after every attempt, newest first, with the
    last error and whether they can be resent.

    A resent one is pending again and a discarded one is closed: neither is listed."""
    with translation.override(ctx.language):
        failed = EventDelivery.objects.filter(status=EventDelivery.Status.DEAD, event__scope_kind=ctx.scope.kind)
        page = failed.select_related("event").order_by("-event__created_at", "-id")[
            data.offset : data.offset + data.limit
        ]
        on = active_apps(ctx.scope)
        return {"items": [_failed_event(delivery, on, ctx.language) for delivery in page], "total": failed.count()}


@operation(
    "base.failed_event.detail",
    kind="query",
    permission=ADMINISTER_HUB,
    input=FailedEventIn,
    output=FailedEventOut,
)
def failed_event_detail(ctx: OperationContext, data: FailedEventIn) -> dict:
    """One delivery of an event between apps that was given up on, by its id, as the list of failed events shows it."""
    delivery = (
        EventDelivery.objects.select_related("event")
        .filter(pk=data.id, status=EventDelivery.Status.DEAD, event__scope_kind=ctx.scope.kind)
        .first()
    )
    if delivery is None:
        raise NotFound(gettext("That failed event is no longer in the queue: refresh the list."))
    with translation.override(ctx.language):
        return _failed_event(delivery, active_apps(ctx.scope), ctx.language)


def _failed_event(delivery: EventDelivery, on: frozenset[str], language: str) -> dict:
    source = delivery.event.name.split(".", 1)[0]
    return {
        "id": delivery.pk,
        "event_id": delivery.event_id,
        "label": event_words.said(delivery.event.name, language),
        "name": delivery.event.name,
        "source_app": source,
        "source_app_name": system.app_name(source),
        "target_app": delivery.app_label,
        "target_app_name": system.app_name(delivery.app_label),
        "route": pgettext("failed event", "From %(source)s to %(target)s")
        % {"source": system.app_name(source), "target": system.app_name(delivery.app_label)},
        "attempts": delivery.attempts,
        "occurred_at": delivery.event.created_at,
        "last_error": _reason(delivery)[:FAILED_EVENT_ERROR_LENGTH],
        "retryable": delivery.app_label in on,
    }


def _reason(delivery: EventDelivery) -> str:
    """Why the delivery was given up, in the viewer's language (the caller overrides it): its words translated, with
    the data they name. A reason whose data no longer fit its words is said as it was kept, rather than breaking the
    list."""
    said = gettext(delivery.last_error)
    if not delivery.last_error_params:
        return said
    try:
        return said % delivery.last_error_params
    except (KeyError, TypeError, ValueError):
        return delivery.last_error
