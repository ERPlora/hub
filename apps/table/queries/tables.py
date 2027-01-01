"""The tables of the room (``table.table.list``, ``table.table.get``) in natural order (2 before 10), and whether a new
check may sit at one.
"""


from django.db.models import CharField, F, Func, Value
from django.db.models.functions import Lower
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.operations import operation

from apps.table.models import Table
from .floor import live_sessions, table_rows, tables_now
from .lookups import find_table, find_zone
from .paging import _page
from .said_number import finds_table
from apps.table.schemas.fields import SHOWN_STATUS_SAID
from apps.table.schemas.tables import TableListIn, TableRefIn
from apps.table.schemas.floor import TableOut, TablePage
from base.ordering import list_order_for
from base.text_search import contains_text

#: Width every run of digits of a table number is padded to, to sort numbers as numbers.
NATURAL_PAD = 12

TABLE_TAKEN = _("Occupied: another check is at this table.")
TABLE_BLOCKED = _("Table out of service: it cannot be seated until it is unblocked.")
TABLE_NOT_IN_USE = _("That table is no longer in use: it is turned off, or its zone is.")

TABLE_ORDER = {
    "number": ("number_sort", "number_lower"),
    "name": ("name",),
    "zone_name": ("zone__name",),
    "capacity": ("capacity",),
    "status": ("shown_now",),
}


def natural_key(expression) -> Func:
    """``number`` with every run of digits left-padded to 12, so text order is natural order.

    ``Barra 2 Bis`` → ``Barra 000000000002 Bis``."""
    padded = Func(
        expression,
        Value("([0-9]+)"),
        Value("0" * NATURAL_PAD + r"\1"),
        Value("g"),
        function="regexp_replace",
        output_field=CharField(),
    )
    return Func(
        padded,
        Value("0*([0-9]{%d})" % NATURAL_PAD),
        Value(r"\1"),
        Value("g"),
        function="regexp_replace",
        output_field=CharField(),
    )


def in_use(table: Table) -> bool:
    """Whether ``table`` and its zone are switched on and not deleted."""
    if table.is_deleted or not table.is_active:
        return False
    return table.zone_id is None or (table.zone.is_active and not table.zone.is_deleted)


def seat_refusal(table: Table):
    """Why a new check cannot sit at ``table`` now, as a person reads it; ``None`` when it can. A table blocked while
    a party eats there is taken until they pay, as the floor plan paints it."""
    if not in_use(table):
        return TABLE_NOT_IN_USE
    if live_sessions().filter(table=table).exists():
        return TABLE_TAKEN
    return TABLE_BLOCKED if table.blocked else None


@operation(
    "table.table.list",
    kind="query",
    permission="table.view_table",
    input=TableListIn,
    output=TablePage,
    expose_api=True,
    ai={
        "description": "List the tables of the room in natural order (2 before 10), each with its status right now "
        "(available, occupied, reserved, blocked), its guests and since when, who serves it, its customer, what it has "
        "run up, whether it asked for the bill and its next reservation of today or just past midnight. Filter "
        "by zone, status (inactive: out of the service view) or number." + SHOWN_STATUS_SAID,
        "asks": {
            "en": (
                "which tables are free right now?",
                "what tables are occupied?",
                "show me all the tables and how they are",
            ),
            "es": (
                "¿qué mesas están libres ahora?",
                "¿qué mesas tengo ocupadas?",
                "enséñame cómo están todas las mesas",
            ),
        },
    },
)
def list_tables(ctx: OperationContext, params: TableListIn) -> dict:  # noqa: C901
    """Lists the tables of the room in natural order (2 before 10), each with its status right now, guests, waiter,
    customer, amount run up and next reservation. Filters by zone, status, number, name, shape, seats and whether it is
    active or in service; of its two statuses, shown_status is the one the screens show (inactive: out of the service
    view with no check open)."""
    now = timezone.now()
    rows = (
        tables_now(now, ctx.scope)
        .select_related("zone")
        .annotate(
            number_sort=Lower(natural_key(F("number"))), number_lower=Lower("number")
        )
    )
    if params.search and params.search.strip():
        rows = rows.filter(finds_table(params.search, "number", "name"))
    if params.number:
        rows = rows.filter(contains_text(params.number.strip(), "number"))
    if params.name:
        rows = rows.filter(contains_text(params.name.strip(), "name"))
    if params.zone_id:
        rows = rows.filter(zone_id=params.zone_id)
    if params.zone:
        rows = rows.filter(zone=find_zone(None, params.zone))
    if params.status:
        rows = rows.filter(shown_now=params.status)
    if params.shape:
        rows = rows.filter(shape=params.shape)
    if params.is_active is not None:
        rows = rows.filter(is_active=params.is_active)
    if params.in_service is not None:
        rows = rows.filter(serving=params.in_service)
    if params.capacity_min is not None:
        rows = rows.filter(capacity__gte=params.capacity_min)
    if params.capacity_max is not None:
        rows = rows.filter(capacity__lte=params.capacity_max)
    return _page(
        rows.order_by(*list_order_for(params.sort, columns=TABLE_ORDER, nulls_last=True)),
        params,
        lambda items: table_rows(items, now),
    )


@operation(
    "table.table.get",
    kind="query",
    permission="table.view_table",
    input=TableRefIn,
    output=TableOut,
    expose_api=True,
    ai={
        "description": "Get one table by its id or its number («table 4», with its zone if the number repeats): its "
        "status right now, its open checks (two after a split), guests, waiter, customer and next reservation."
        + SHOWN_STATUS_SAID,
        "asks": {
            "en": (
                "how's table 4 doing?",
                "is table 7 on the terrace free?",
                "who's serving table 2?",
            ),
            "es": (
                "¿cómo está la mesa 4?",
                "¿está libre la 7 de la terraza?",
                "¿quién atiende la mesa 2?",
            ),
        },
    },
)
def get_table(ctx: OperationContext, params: TableRefIn) -> dict:
    """Returns one table by its id or its number (and zone, when the number repeats), with its status right now, open
    checks, guests, waiter and next reservation. After a split it has two open checks; of its two statuses, shown_status
    is the one the screens show (inactive: out of the service view with no check open)."""
    now = timezone.now()
    shown = tables_now(now, ctx.scope).select_related("zone")
    return table_rows([find_table(params.id, params.table, params.zone, rows=shown)], now)[0]
