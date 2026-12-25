"""The hold a reservation of Reservations keeps on its table (``table.hold.by_reservation``), while it holds it, the hold
a release takes by its reference (``table.hold.find``), and the holds still on, which the platform's expiry marks once
their window ends."""

from django.db.models import QuerySet
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation

from apps.table.models import Hold
from apps.table.queries.floor import table_label
from apps.table.schemas.holds import HoldByReservationIn, HoldFoundOut, HoldOut, HoldRefIn
from base.assistant.card_period import period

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
    ai=INTERNAL,
)
def find_hold(ctx: OperationContext, params: HoldRefIn) -> dict:
    """The hold still on that a release takes by its reference, named as its card names it: the release checks it before
    its card, so one no longer there draws none."""
    hold = (
        held()
        .select_related("table__zone")
        .filter(source=params.source, source_ref=params.source_ref)
        .first()
    )
    if hold is None:
        raise NotFound(str(HOLD_NOT_FOUND), code="table.hold_not_found")
    return {"id": hold.pk, "label": hold_label(hold, ctx.language)}
