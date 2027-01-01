"""Opening a check, and the steps every write on an open check shares: locking it, its pending lines, its total and
its version."""

from dataclasses import replace
from uuid import UUID

from django.db import IntegrityError
from django.db.models import F, Max, Sum
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import atomic, operation
from live.outbox import record_event

from apps.customer.queries.orders import linked_customer_id
from apps.sale import assistant_lines, events
from apps.sale.models.orders import Order, OrderLine
from apps.sale.models.sales import Sale
from apps.sale.queries.appointment_sales import appointments_of, open_check_of
from apps.sale.queries.business import actor
from apps.sale.queries.checkout import check_total, loose_lines
from apps.sale.queries.orders import ORDER_CHANGED, find_order, order_detail
from apps.sale.queries.people import member_name
from apps.sale.queries.service_lines import Booking
from apps.sale.schemas.orders import OrderOpenIn, OrderOut
from base.assistant import card_order
from base.operations import call

#: What the assistant's card says of a new check with nothing on it, which the till calls «New check».
BLANK_CHECK = _("New check, empty and with no table or title")
ORDER_UNAVAILABLE = _("That check is no longer open.")
LINE_NOT_AVAILABLE = _(
    "That line can no longer be changed: it was sent to the kitchen, charged or removed."
)
LINE_COVERED_BY_VOUCHER = _(
    "That line is paid with a voucher: undo the voucher before changing it."
)


def lock_orders(ids) -> list[Order]:
    """Locks the checks ``ids`` in id order; those still there.

    Every write on a check locks it before what hangs from it (its lines, the sale that charges it), and so does
    the Hub admin's «Delete» (admin.py) before Django checks what protects it and gathers its lines: it waits for
    the write under way and takes what that write left, instead of failing on it at its COMMIT. A write that locks
    several (a merge) takes them here, in id order: two of them never wait in a circle.
    """
    return list(Order.objects.select_for_update().filter(pk__in=ids).order_by("id"))


def lock_rows(model, ids) -> list:
    """Locks the departments or payment methods ``ids`` in id order; those still there.

    A write that names one (an open-price line at a department, a tender of a payment method) holds it before it
    writes what points at it (``queries.rows.held``), and the Hub admin's «Delete» (admin.py) locks it here before Django
    checks what protects it: whichever comes second waits. The deletion then finds what the write wrote and answers
    «Cannot delete», or the write finds the row gone, instead of either failing at its COMMIT. Several rows are taken
    in id order, as the writes hold them: the two never wait in a circle.
    """
    return list(model.objects.select_for_update().filter(pk__in=ids).order_by("id"))


def _open_order(order_id: UUID) -> Order:
    """The check, locked; refused when it is no longer open (it was charged or voided under the screen)."""
    order = find_order(order_id, lock=True)
    if order.status != Order.Status.OPEN:
        raise Conflict(str(ORDER_CHANGED), code="sale.order_changed")
    return order


def _still_open(order_id: UUID) -> Order:
    """The check, locked, for a change of the check itself: a closed one is unavailable."""
    order = find_order(order_id, lock=True)
    if order.status != Order.Status.OPEN:
        raise Conflict(str(ORDER_UNAVAILABLE), code="sale.order_unavailable")
    return order


def _pending_line(
    order: Order,
    line_id: UUID,
    *,
    unfired: bool = True,
    message=LINE_NOT_AVAILABLE,
    code="sale.order_line_not_available",
) -> OrderLine:
    lines = order.lines.live().unpaid().select_for_update().filter(pk=line_id)
    if unfired:
        lines = lines.filter(fired_at__isnull=True)
    line = lines.first()
    if line is None:
        raise Conflict(str(message), code=code)
    return line


def _next_position(order: Order) -> int:
    return (order.lines.aggregate(last=Max("position"))["last"] or 0) + 1


def _recount(order: Order) -> None:
    """What Open checks, the floor plan and the name of a check with no title say it comes to: the till's «Total».
    A check that cannot be valued as it stands (a line with no tax rule, a fixed discount above what is left) still
    takes the write, with its lines' own sum: the till says why when it is opened."""
    try:
        order.provisional_total = check_total(order)
    except Conflict:
        order.provisional_total = (
            order.lines.live().unpaid().aggregate(total=Sum("line_total"))["total"] or 0
        )


def _touch(ctx: OperationContext, order: Order, *, event: bool = True) -> None:
    """Recompute the provisional total, raise the version and say the check changed."""
    _recount(order)
    order.version = F("version") + 1
    order.save(update_fields=["provisional_total", "version", "updated_at"])
    if event:
        record_event(ctx, events.ORDER_CHANGED, {"order_id": str(order.id)})


def _close_if_charged(ctx: OperationContext, order: Order) -> None:
    """A check of an appointment with a part charged, on it or on another check of hers, and nothing left on it ends as
    if its last line had been charged: left open and empty, the appointment would never be charged."""
    if order.lines.live().unpaid().exists():
        return
    charged = Sale.objects.exclude(status=Sale.Status.VOIDED).values("id")
    owners = appointments_of(order)
    if not any(OrderLine.objects.of_appointment(owner).filter(sale__in=charged).exists() for owner in owners):
        return
    order.status = Order.Status.COMPLETED
    order.closed_at = timezone.now()
    order.save(update_fields=["status", "closed_at", "updated_at"])
    _record_completed(ctx, order)


def _record_completed(ctx: OperationContext, order: Order) -> None:
    owners = [str(owner) for owner in appointments_of(order)]
    first = owners[0] if owners else None
    record_event(
        ctx, events.ORDER_COMPLETED, {"order_id": str(order.id), "appointment_id": first, "appointment_ids": owners}
    )


def _name_appointment(order: Order, lines: list[OrderLine]) -> None:
    """``lines`` leaving ``order`` keep the appointment they charge there (the caller saves them)."""
    for line in lines:
        line.appointment_id = line.appointment_id or order.appointment_id


def _appointment_customer(order: Order, lines: list[OrderLine]) -> UUID | None:
    """The customer of a check every line of which charges one same appointment, for the ``lines`` that leave it: as
    they stay that appointment's, they stay hers. On any other check (a table's, a walk-in's, two appointments joined)
    they are somebody else's: nobody's until the till says whose."""
    owners = {line.appointment_id or order.appointment_id for line in order.lines.all()} if lines else set()
    return linked_customer_id(order.id) if len(owners) == 1 and None not in owners else None


def _put_customer(ctx: OperationContext, order: Order, customer_id: UUID) -> None:
    """The check is that customer's in Customers, as the till's «Assign customer» leaves it. She was already on the
    check it comes from, so whoever splits it needs no right to assign customers."""
    teller = replace(ctx, permissions=ctx.permissions | {"customer.manage"})
    call(teller, "customer.order.link", {"order_id": str(order.id), "customer_id": str(customer_id)})


def _share_check(order: Order, joining: list[OrderLine]) -> None:
    """A check of an appointment that takes in lines of another one, or of none, is no longer that appointment's alone:
    each of its lines says whose it is, and what is added to it from then on is nobody's."""
    if order.appointment_id is not None and any(line.appointment_id != order.appointment_id for line in joining):
        _let_go(order)


def _let_go(order: Order) -> None:
    """The check stops being an appointment's: only its lines say what they charge."""
    order.lines.filter(appointment_id=None).update(appointment_id=order.appointment_id)
    order.appointment_id = None
    order.save(update_fields=["appointment_id", "updated_at"])


def _save_lines(order: Order, lines: list[OrderLine]) -> None:
    position = _next_position(order)
    for offset, line in enumerate(lines):
        line.order = order
        line.position = position + offset
    OrderLine.objects.bulk_create(lines)


def _out(order: Order) -> dict:
    order.refresh_from_db()
    return order_detail(order)


def _guard_covered(line: OrderLine) -> None:
    """A line a voucher pays keeps its quantity, comp and discount: the voucher is undone first."""
    if line.voucher_session_id is not None:
        raise Conflict(
            str(LINE_COVERED_BY_VOUCHER), code="sale.line_covered_by_voucher"
        )


@operation(
    "sale.order.open",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="sale.add_sale",
    input=OrderOpenIn,
    output=OrderOut,
    # A dict, not AI(...): AI has no ``items``, who says each line on the card (base.assistant.card_items).
    ai={
        "description": "Open a check (an open ticket), empty or with lines: products of the catalog (by id, SKU or name, priced "
        "by the catalog and frozen), services of Services (by id or name) and, with the open-price permission, "
        "open-price lines by department. A title helps find it among the open checks. An appointment has one open "
        "check at a time: opening it again answers that check (already) and adds nothing.",
        "risk": "normal",
        "asks": {
            "en": (
                "start a check for table 4",
                "open a tab for Ana with two beers",
                "open a ticket with a coffee",
            ),
            "es": (
                "ábreme una cuenta para la mesa 4",
                "abre la cuenta de la terraza con dos cañas",
                "abre un ticket con un café",
            ),
        },
        "items": assistant_lines.CHECK_LINES,
        "summary": card_order.unnamed(
            "sale.order.open", BLANK_CHECK, "label", "appointment_id", *assistant_lines.CHECK_LINES
        ),
    },
)
def open_order(ctx: OperationContext, data: OrderOpenIn) -> dict:
    """Opens a check (an open ticket), empty or with lines: catalog products, services, menus and, with the
    open-price permission, open-price lines.

    Each line's price is frozen on it. An appointment has one open check at a time: opening it again answers that
    check and adds nothing."""
    # An appointment has one open check at a time: a second «Charge» answers it as it is (``already``).
    if data.appointment_id is not None and (existing := open_check_of(data.appointment_id)):
        return {**order_detail(existing), "already": True}
    staff_name = member_name(ctx, data.staff_id)
    lines = loose_lines(
        ctx,
        data.lines,
        data.open_lines,
        data.service_lines,
        Booking(data.appointment_id),
        hold=True,
        combo_lines=data.combo_lines,
    )
    try:
        with atomic():
            order = Order.objects.create(
                source=data.source,
                label=data.label,
                notes=data.notes,
                appointment_id=data.appointment_id,
                staff_id=data.staff_id,
                staff_name=staff_name,
                created_by=actor(ctx),
            )
    except IntegrityError:
        # The same appointment opened on another device at the same time: that check is the one.
        existing = open_check_of(data.appointment_id)
        if existing is None:
            raise
        return {**order_detail(existing), "already": True}
    _save_lines(order, lines)
    _recount(order)
    order.save(update_fields=["provisional_total"])
    record_event(
        ctx, events.ORDER_OPENED, {"order_id": str(order.id), "lines_count": len(lines)}
    )
    return order_detail(order)
