"""The kitchen's history (KITCHEN-F25): what was done, by whom and when."""

import datetime as dt

from django.utils.translation import pgettext
from live.context import OperationContext
from live.operations import operation

from apps.kitchen.models.history import LogEntry
from apps.kitchen.queries.reads import start_of
from apps.kitchen.schemas.history import LogListIn, LogPage
from apps.sale.queries.people import person_names
from base.ordering import list_order_for
from base.actors import by_platform
from base.text_search import contains_text


def log_row(entry: LogEntry, names: dict[str, str] | None = None) -> dict:
    """An entry of the History; ``names`` turns the username it saved into the name a person reads."""
    name = (names or {}).get(entry.actor, entry.actor)
    return {
        "id": entry.id,
        "action": entry.action,
        "ticket_id": entry.ticket_id,
        "ticket_number": entry.ticket.number,
        "item_name": entry.item.name if entry.item else "",
        "station_name": entry.station.name if entry.station else "",
        "actor": name,
        "by_platform": by_platform(entry.actor),
        "who": pgettext("kitchen history", "System") if by_platform(entry.actor) else name,
        "notes": entry.notes,
        "created_at": entry.created_at,
    }


@operation(
    "kitchen.log.list",
    kind="query",
    permission="kitchen.view_log",
    input=LogListIn,
    output=LogPage,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "who voided number 12?",
                "what happened on the display yesterday?",
            ),
            "es": (
                "¿quién anuló la comanda 12?",
                "enséñame el historial de platos de ayer",
            ),
        },
        "description": "The kitchen's history, newest first unless sorted by when or by action: what happened (received, dish ready, served, "
        "cancelled…), on which ticket and dish, who did it and when; searching the ticket's number or the notes, "
        "by action and by days."
    },
)
def list_log(ctx: OperationContext, params: LogListIn) -> dict:
    """Lists the kitchen's history, newest first: what happened to each ticket and dish, who did it and when.

    It searches the ticket's number or the notes and filters by action, by ticket and by days."""
    entries = LogEntry.objects.select_related("ticket", "item", "station")
    if params.search:
        entries = entries.filter(contains_text(params.search, "ticket__number", "notes"))
    if params.action is not None:
        entries = entries.filter(action=params.action)
    if params.ticket_id is not None:
        entries = entries.filter(ticket_id=params.ticket_id)
    if params.date_from is not None:
        entries = entries.filter(created_at__gte=start_of(params.date_from))
    if params.date_to is not None:
        entries = entries.filter(
            created_at__lt=start_of(params.date_to + dt.timedelta(days=1))
        )
    entries = entries.order_by(*list_order_for(params.sort, "created_at"))
    page = list(entries[params.offset : params.offset + params.limit])
    names = person_names(entry.actor for entry in page)
    return {
        "rows": [log_row(entry, names) for entry in page],
        "total": entries.count(),
        "limit": params.limit,
        "offset": params.offset,
    }
