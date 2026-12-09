"""How Sales names its checks by their ids, many at a time: what the assistant's card says of a check
(``sale.record.get``) and what another app that keeps the ids of checks shows for a whole page of them
(``sale.order.names``: the orders linked to a customer's card), in as many queries for one check as for a hundred."""

from collections import defaultdict
from uuid import UUID

from django.utils import timezone
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.sale.models.orders import Order
from apps.sale.queries.business import business_currency, money_text
from apps.sale.queries.other_apps import answer_if_on
from apps.sale.queries.ownership import SALES
from apps.sale.schemas.records import OrderNamesIn, OrderNamesOut
from base.assistant.cards import moment
from base.business import business_zone

#: Tables' read of where many checks sit now (Sales does not require Tables), and the state of a check at a table.
CHECK_TABLES = "table.session.by_orders"
SEATED = "open"


def check_names(ctx: OperationContext, order_ids: list[UUID]) -> dict[UUID, str]:
    """The name of each check Sales has among ``order_ids``, by its id. An open check at a table as Tables says where
    it is («4 (Dining room)»), in the reader's language: its title is written once, in the language of whoever seated
    it. Any other open or voided check as «Open checks» lists it: by its title or, with none, by its amount and the hour
    it was opened («0,00 € · 9:15»), as an amount alone tells no empty check from another. A charged check by its title
    and the numbers of the sales it became that the reader may see, the ones «Sales» lists it by; with no title they
    alone name it, as nothing is left to charge on it; with no title and no sale of hers to see, nothing of it is the
    reader's to read and it is left out, as a check Sales does not have."""
    orders = list(Order.objects.filter(pk__in=order_ids))
    charged = [order.pk for order in orders if order.status == Order.Status.COMPLETED]
    numbers = _sale_numbers(ctx, charged) if charged else {}
    tables = _tables_of(ctx, [order.pk for order in orders if order.status == Order.Status.OPEN])
    currency = business_currency(ctx) if any(not order.label for order in orders) else ""
    names = {order.pk: _name(ctx, order, numbers, tables, currency) for order in orders}
    return {order_id: name for order_id, name in names.items() if name}


def _name(ctx: OperationContext, order: Order, numbers: dict, tables: dict, currency: str) -> str:
    if order.status == Order.Status.COMPLETED:
        return " · ".join(part for part in (order.label, numbers.get(order.pk, "")) if part)
    return tables.get(order.pk) or order.label or _untitled(ctx, order, currency)


def _untitled(ctx: OperationContext, order: Order, currency: str) -> str:
    opened = timezone.localtime(order.created_at, business_zone()).time().isoformat(timespec="minutes")
    return f"{money_text(order.provisional_total, currency)} · {moment(opened, 'time', ctx.language)}"


def _sale_numbers(ctx: OperationContext, order_ids: list[UUID]) -> dict[UUID, str]:
    """The numbers of the sales each charged check became, in the order they were charged: those the reader may see,
    as «Sales» shows them (without «See all sales», her own)."""
    numbers = defaultdict(list)
    sales = SALES.visible(ctx).filter(order_id__in=order_ids).order_by("created_at", "id")
    for order_id, number in sales.values_list("order_id", "number"):
        numbers[order_id].append(number)
    return {order_id: ", ".join(listed) for order_id, listed in numbers.items()}


def _tables_of(ctx: OperationContext, order_ids: list[UUID]) -> dict[UUID, str]:
    """Where Tables says each check sits, read as whoever asks, in one read; none when no table holds it, or when Tables
    is absent, off or not theirs to read."""
    seats = answer_if_on(ctx, CHECK_TABLES, {"order_ids": [str(order_id) for order_id in order_ids]}) if order_ids else None
    tables: dict[UUID, str] = {}
    for row in seats.rows if seats else ():
        if row.status == SEATED:
            tables.setdefault(row.order_id, row.label)
    return tables


# Not an assistant tool: what another app that keeps the ids of checks shows for a page of them (Customers' linked
# orders, CUSTOMER-F19), never the ids; a check Sales does not have is left out.
@operation(
    "sale.order.names",
    kind="query",
    permission="sale.view_sale",
    input=OrderNamesIn,
    output=OrderNamesOut,
    ai=INTERNAL,
)
def name_orders(ctx: OperationContext, params: OrderNamesIn) -> dict:
    asked = list(dict.fromkeys(params.order_ids))
    names = check_names(ctx, asked)
    return {"rows": [{"order_id": order_id, "name": names[order_id]} for order_id in asked if order_id in names]}
