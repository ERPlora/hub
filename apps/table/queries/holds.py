"""The tables set aside by hand (``table.hold.list``), the hold a reservation of Reservations keeps on its table
(``table.hold.by_reservation``), the hold a release takes by its reference (``table.hold.find``), and the holds still
on, which the platform's expiry marks once their window ends."""

import datetime as dt

from django.db.models import QuerySet
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import Hidden, operation

from apps.table.models import Hold
from apps.table.queries.floor import table_label
from apps.table.queries.lookups import find_table, find_zone
from apps.table.queries.paging import _page
from apps.table.schemas.holds import (
    HoldByReservationIn,
    HoldFoundOut,
    HoldListIn,
    HoldOut,
    HoldPage,
    HoldRefIn,
)
from base.assistant.card_period import period
from base.business import business_zone
from base.text_search import contains_text

HOLD_NOT_FOUND = _(
    "That hold is not there any more: it was released, it expired, or that booking never held a table."
)
#: The platform's own writes and reads (reactions, the expiry and when it has work): the system has «*»; no role is
#: given this one.
SYSTEM = "table.system"


def held() -> QuerySet:
    """The holds still on, not seated, released nor expired: what the expiry marks once their ``held_until`` passes
    (TABLE-F29)."""
    return Hold.objects.filter(status=Hold.Status.HELD)


def hold_row(hold: Hold) -> dict:
    return {
        "id": hold.pk,
        "table_id": hold.table_id,
        "source": hold.source,
        "source_ref": hold.source_ref,
        "held_from": hold.held_from,
        "held_until": hold.held_until,
        "party_size": hold.party_size,
        "label": hold.label,
        "status": hold.status,
    }


def _on_day(day: dt.date) -> dict:
    """The filter of the holds on at some time of ``day`` on the business's clock, one past midnight included."""
    starts = dt.datetime.combine(day, dt.time.min, tzinfo=business_zone())
    ends = dt.datetime.combine(day + dt.timedelta(days=1), dt.time.min, tzinfo=business_zone())
    return {"held_from__lt": ends, "held_until__gt": starts}


@operation(
    "table.hold.list",
    kind="query",
    permission="table.view_table",
    input=HoldListIn,
    output=HoldPage,
    expose_api=True,
    ai={
        "description": "List the tables set aside by hand and not released yet, today's and later ones, by their "
        "table, whom they are for or their day: which table, when, for whom and the reference table.hold.release "
        "takes. A reservation of Reservations is not one of them.",
        "asks": {
            "en": (
                "which tables have we set aside manually?",
                "are we keeping a table for Pedro?",
                "is table 6 set aside for anyone tomorrow?",
            ),
            "es": (
                "¿qué tenemos apartado a mano para hoy?",
                "¿le estamos guardando sitio a Pedro?",
                "¿la 6 está apartada para alguien mañana?",
            ),
        },
    },
)
def list_holds(ctx: OperationContext, params: HoldListIn) -> dict:
    """Lists the tables set aside by hand and not released yet, today's and later ones: which table, when, for whom and
    the reference table.hold.release takes. Filters by table, zone, name and day; a hold kept for a reservation of
    Reservations is not listed (table.hold.by_reservation gives it)."""
    holds = (
        held()
        .select_related("table__zone")
        .filter(source=Hold.Source.MANUAL, held_until__gt=timezone.now())
    )
    if params.table:
        holds = holds.filter(table=find_table(None, params.table, params.zone))
    elif params.zone:
        holds = holds.filter(table__zone=find_zone(None, params.zone))
    if params.label:
        holds = holds.filter(contains_text(params.label, "label"))
    if params.day:
        holds = holds.filter(**_on_day(params.day))
    return _page(
        holds.order_by("held_from", "id"),
        params,
        lambda rows: [hold_row(hold) | {"table_label": table_label(hold.table)} for hold in rows],
    )


@operation(
    "table.hold.by_reservation",
    kind="query",
    permission="table.view_table",
    input=HoldByReservationIn,
    output=HoldOut,
    expose_api=True,
    ai={
        "description": "Get the hold a reservation of Reservations keeps on its table, while it holds it: the table, "
        "its window and the name it paints on the table.",
        "asks": {
            "en": (
                "which table is Ana's booking holding?",
                "what table did we keep for the Garcia reservation?",
            ),
            "es": (
                "¿qué mesa tiene guardada la reserva de Ana?",
                "¿qué mesa retiene la reserva de los García?",
            ),
        },
    },
)
def hold_by_reservation(ctx: OperationContext, params: HoldByReservationIn) -> dict:
    """Returns the hold a reservation of Reservations keeps on its table while it holds it: the table, its time window
    and the name it paints on the table."""
    hold = (
        Hold.objects.filter(
            source=Hold.Source.RESERVATION,
            source_ref=str(params.reservation_id),
            status=Hold.Status.HELD,
            held_until__gt=timezone.now(),
        )
        .order_by("held_from", "id")
        .first()
    )
    if hold is None:
        raise NotFound(str(HOLD_NOT_FOUND), code="table.hold_not_found")
    return hold_row(hold)


def hold_label(hold: Hold, language: str) -> str:
    """How a card names a hold: its table with its zone, whom it is for (nothing without a name) and when, as the
    person's language writes a period."""
    parts = (table_label(hold.table), hold.label, period(hold.held_from, hold.held_until, language))
    return " · ".join(part for part in parts if part)


@operation(
    "table.hold.find",
    kind="query",
    permission="table.view_table",
    input=HoldRefIn,
    output=HoldFoundOut,
    ai=Hidden(reason="system"),
)
def find_hold(ctx: OperationContext, params: HoldRefIn) -> dict:
    """Finds a hold still on by its reference and source, named by its table with its zone, whom it is for and when. One
    already released, spent or expired is not found."""
    hold = (
        held()
        .select_related("table__zone")
        .filter(source=params.source, source_ref=params.source_ref)
        .first()
    )
    if hold is None:
        raise NotFound(str(HOLD_NOT_FOUND), code="table.hold_not_found")
    return {"id": hold.pk, "label": hold_label(hold, ctx.language)}
