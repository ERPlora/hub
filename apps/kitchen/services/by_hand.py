"""A ticket by hand (KITCHEN-F23)."""

from decimal import ROUND_HALF_UP, Decimal

from django.utils import timezone
from live.context import OperationContext
from live.operations import operation

from apps.inventory.models import Product
from apps.kitchen import events
from apps.kitchen.models.fields import ACTOR_MAX_LENGTH
from apps.kitchen.models.history import LogAction
from apps.kitchen.models.stations import Station
from apps.kitchen.models.tickets import Ticket, TicketItem
from apps.kitchen.queries.catalog import find_product
from apps.kitchen.queries.reads import business_day
from apps.kitchen.queries.routing import routing
from apps.kitchen.schemas.tickets import TicketCreateIn, TicketOut
from apps.kitchen.services.attempts import ticket_before
from apps.kitchen.services.paper import _print_round
from apps.kitchen.services.settling import begin, out
from apps.kitchen.services.writes import _ticket_event, actor, take_number, write_log
from base.assistant import card_order
from base.attempts import attempt_of
from base.queries.people import acting_name


def _catalogue_fields(product: Product, quantity: Decimal) -> dict:
    """What a dish by hand takes from its product: its name, unit, first category and amount for ``quantity``."""
    return {
        "product_id": product.id,
        "category_id": product.categories.order_by("name", "id").values_list("id", flat=True).first(),
        "name": product.name,
        "unit": product.unit,
        "total": int((Decimal(product.price) * quantity).quantize(Decimal("1"), ROUND_HALF_UP)),
    }


def _station_fields(station: Station) -> dict:
    """The station of a dish, with where it comes out as it is set today."""
    return {
        "station": station,
        "station_name": station.name,
        "destination": station.destination,
        "printer_usage": station.printer_usage,
        "printer_name": station.printer_name,
    }


@operation(
    "kitchen.ticket.create",
    kind="command",
    permission="kitchen.add_ticket",
    input=TicketCreateIn,
    output=TicketOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "put through a crew meal with two burgers",
                "add a dish to remake by hand",
            ),
            "es": (
                "haz una comanda a mano para rehacer una ensalada",
                "crea una comanda con dos bocadillos para el almuerzo",
            ),
        },
        "description": "Make a kitchen ticket by hand, with no check (a staff meal, a dish to remake): its type, "
        "where it goes, notes and its dishes (products of the catalogue by name, or free text), each to its station.",
        "risk": "normal",
        "summary": card_order.said_first("label", "items"),
        "check": "kitchen.ticket.products",
    },
)
def create_ticket(ctx: OperationContext, data: TicketCreateIn) -> dict:
    """Makes a kitchen ticket by hand, with no check behind it (a staff meal, a dish to remake), and sends each dish to
    its station.

    Its dishes are products of the catalogue, by id or by name, or free text; without a type it takes the settings'
    default."""
    settings = begin(ctx)
    if (already := ticket_before(data)) is not None:
        return out(already)
    now = timezone.now()
    day = business_day(now)
    sequence = take_number(day)
    ticket = Ticket.objects.create(
        number=f"{day:%Y%m%d}-{sequence:04d}",
        day=day,
        sequence=sequence,
        label=data.label,
        order_type=data.order_type or settings.default_order_type,
        notes=data.notes,
        waiter=acting_name(ctx)[:ACTOR_MAX_LENGTH],
        received_at=now,
        created_by=actor(ctx),
        **attempt_of(data),
    )
    products = [
        find_product(dish.product_id, dish.product) if dish.product_id or dish.product else None for dish in data.items
    ]
    route = routing(product.id for product in products if product)
    items = [
        TicketItem(
            ticket=ticket,
            position=position,
            quantity=dish.quantity,
            notes=dish.notes,
            **(_catalogue_fields(product, dish.quantity) if product else {"name": dish.name}),
            **(_station_fields(route[product.id]) if product and product.id in route else {}),
        )
        for position, (dish, product) in enumerate(zip(data.items, products, strict=True), start=1)
    ]
    TicketItem.objects.bulk_create(items)
    ticket.total = sum(item.total for item in items)
    ticket.save(update_fields=["total"])
    write_log(ticket.id, LogAction.CREATED, who=actor(ctx), at=now)
    _ticket_event(ctx, events.TICKET_CREATED, ticket)
    return out(ticket, _print_round(ctx, ticket))
