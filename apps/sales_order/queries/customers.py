"""The customers an order is taken for (SALES_ORDER-F01): Customers' cards, each with its last order here and what it
still owes, as Invoicing says (none for whoever does not see invoices), and the three with the newest orders."""

from django.db.models import Max
from live.context import OperationContext
from live.errors import NotFound
from live.operations import operation

from apps.sales_order.models import SalesOrder
from apps.sales_order.schemas.customers import CustomersIn, CustomersOut
from base.operations import answer_if_on, call

RECENT = 3
DEBT = ("owed", "overdue", "overdue_count")


def _live_orders():
    return SalesOrder.objects.exclude(status=SalesOrder.Status.CANCELLED)


def _owed(ctx: OperationContext, ids: list) -> dict | None:
    """What each card owes, by its id; ``None`` when whoever asks does not see invoices."""
    if not ids:
        return {}
    answer = answer_if_on(ctx, "invoice.invoice.owed", {"customer_ids": [str(pk) for pk in ids]})
    return None if answer is None else {row.customer_id: row for row in answer.rows}


def _debt(owed: dict | None, customer_id) -> dict:
    """What a card owes as its row says it: nothing for a card that owes nothing, none for whoever cannot know."""
    if owed is None:
        return dict.fromkeys(DEBT)
    row = owed.get(customer_id)
    return {field: getattr(row, field) for field in DEBT} if row else dict.fromkeys(DEBT, 0)


def _recent_ids() -> list:
    """The customers of the newest orders, three at most, each once."""
    newest = _live_orders().values("customer_id").annotate(last=Max("created_at")).order_by("-last")
    return [row["customer_id"] for row in newest[:RECENT]]


def _card(ctx: OperationContext, customer_id):
    try:
        return call(ctx, "customer.customer.detail", {"id": str(customer_id)})
    except NotFound:
        return None


def _rows(ctx: OperationContext, cards: list) -> list[dict]:
    """Each card as the list shows it: its town, its last order here and what it owes."""
    ids = [card.id for card in cards]
    newest = _live_orders().filter(customer_id__in=ids).values("customer_id").annotate(last=Max("created_at"))
    last = {row["customer_id"]: row["last"] for row in newest}
    owed = _owed(ctx, ids)
    return [
        {"id": card.id, "name": card.name, "tax_id": card.tax_id, "city": card.city, "last_order_at": last.get(card.id)}
        | _debt(owed, card.id)
        for card in cards
    ]


@operation(
    "sales_order.order.customers",
    kind="query",
    permission="sales_order.view",
    input=CustomersIn,
    output=CustomersOut,
    ai={
        "description": "The customers to take an order for, by name, with a search by name, tax ID or company: each "
        "with their town, their last order and what they still owe (their unpaid invoices, and the overdue part "
        "apart); and the three customers with the newest orders.",
        "asks": {
            "en": ("who can I take an order for?", "how much does Bar La Plaza owe before I take its order?"),
            "es": ("¿a qué clientes les puedo tomar pedido?", "¿cuánto debe el Bar La Plaza antes de tomarle el pedido?"),
        },
    },
)
def customers(ctx: OperationContext, params: CustomersIn) -> dict:
    asked = {"search": params.search, "sort": "name", "limit": params.limit, "offset": params.offset}
    if params.customer_id:
        cards = [card for card in [_card(ctx, params.customer_id)] if card is not None]
        return {"rows": _rows(ctx, cards), "total": len(cards), "limit": params.limit, "offset": 0, "recent": []}
    page = call(ctx, "customer.customer.list", {key: value for key, value in asked.items() if value is not None})
    recent = [card for card in (_card(ctx, pk) for pk in _recent_ids()) if card is not None]
    return {
        "rows": _rows(ctx, list(page.rows)),
        "total": page.total,
        "limit": page.limit,
        "offset": page.offset,
        "recent": _rows(ctx, recent),
    }
