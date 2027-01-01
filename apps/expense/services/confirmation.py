"""Confirming an expense: the data the register of received invoices asks for, the warning of a possible duplicate,
the next register number of the business's year and the supplier's card, born on its first expense.

The number comes from the year's counter with ``UPDATE … RETURNING`` (an ``F() + 1`` read back), in the transaction
that confirms: two confirmations at once wait for each other and never share a number nor leave a hole.
"""

from django.db import IntegrityError
from django.db.models import F
from django.utils import timezone, translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload
from live.operations import atomic, operation
from live.outbox import record_event

from apps.expense import events
from apps.expense.models import Expense, RegistryCounter, Supplier
from apps.expense.queries.expenses import MANAGE, detail, find_expense, possible_duplicates
from apps.expense.schemas import TO_FILL, ConfirmIn, ExpenseOut
from base.business import business_zone

STILL_READING = _("This expense is still being read.")
ADD_VAT_LINE = _("Add at least one VAT line. If the invoice has no VAT, use 0%.")
NOT_CONFIRMED = _("Some data are missing to confirm the expense.")
POSSIBLE_DUPLICATE = _("It may be a duplicate of %(others)s: discard it, or confirm it as another invoice.")


@operation(
    "expense.expense.confirm",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=MANAGE,
    input=ConfirmIn,
    output=ExpenseOut,
    expose_api=True,
    ai={
        "description": "Confirms a received invoice or receipt that was reviewed, by its id: it gets its place in the "
        "year's register, the card of who issued it is filed and from then on it counts. When it looks like an expense "
        "already there, it is only confirmed with other_invoice, once the person says it is a different one.",
        "risk": "normal",
        "check": "expense.expense.get",
        "asks": {
            "en": ("confirm the expense I have reviewed", "that expense is right, register it"),
            "es": ("confirma el gasto de la luz, ya está revisado", "confirma ese gasto, ya lo he revisado"),
        },
    },
)
def confirm(ctx: OperationContext, data: ConfirmIn) -> dict:
    """Confirms a reviewed invoice or receipt, by its id: it gets its place in the year's register and from then on counts.
    The card of who issued it is filed among the suppliers. One that looks like an expense already there is refused
    unless other_invoice is true, as it is a different one; one still being read or missing a required datum is refused
    too, and one already confirmed stays as it is."""
    expense = find_expense(data.id, lock=True)
    if expense.status == Expense.Status.CONFIRMED:
        return detail(expense)
    refuse_while_reading(ctx, expense)
    with translation.override(ctx.language):
        refuse_missing(expense)
        if not data.other_invoice:
            _refuse_duplicates(expense)
    file_supplier(ctx, expense)
    now = timezone.now()
    expense.registry_year = timezone.localdate(now, timezone=business_zone()).year
    expense.registry_number = _take_number(expense.registry_year)
    expense.status, expense.confirmed_at = Expense.Status.CONFIRMED, now
    expense.save()
    record_event(ctx, events.EXPENSE_CONFIRMED, {"id": str(expense.pk)})
    return detail(expense)


def refuse_while_reading(ctx: OperationContext, expense: Expense) -> None:
    if expense.status == Expense.Status.READING:
        with translation.override(ctx.language):
            raise Conflict(str(STILL_READING), code="expense.still_reading")


def missing(expense: Expense) -> list[str]:
    """The data confirming ``expense`` asks for that it lacks: always its supplier and date and its total (or tax
    lines); of an invoice, also its number and a tax line. The supplier's tax ID is never asked for: a foreign
    supplier's invoice may print none, and its supplier is then filed by name."""
    lines = expense.tax_lines.exists()
    wanted = {
        "supplier_name": bool(expense.supplier_name.strip()),
        "issue_date": expense.issue_date is not None,
        "total": lines or expense.total != 0,
    }
    if expense.kind == Expense.Kind.INVOICE:
        wanted |= {"number": bool(expense.number), "vat_breakdown": lines}
        wanted.pop("total")
    return [field for field, given in wanted.items() if not given]


def refuse_missing(expense: Expense) -> None:
    lacking = missing(expense)
    if lacking:
        said = {field: str(ADD_VAT_LINE if field == "vat_breakdown" else TO_FILL) for field in lacking}
        raise InvalidPayload(str(NOT_CONFIRMED), code="invalid_payload", fields=said)


def _refuse_duplicates(expense: Expense) -> None:
    others = possible_duplicates(expense)
    if others:
        said = ", ".join(f"{other.supplier_name} {other.number}".strip() for other in others)
        raise Conflict(str(POSSIBLE_DUPLICATE) % {"others": said}, code="expense.possible_duplicate")


def file_supplier(ctx: OperationContext, expense: Expense) -> None:
    """Links ``expense`` to its supplier's card (by tax ID; without one, by name), born now if it has none."""
    tax_id = expense.supplier_tax_id.strip().upper()
    name = expense.supplier_name.strip()
    expense.supplier_tax_id = tax_id
    cards = Supplier.objects.filter(tax_id=tax_id) if tax_id else Supplier.objects.filter(tax_id="", name__iexact=name)
    supplier = cards.order_by("created_at", "id").first()
    if supplier is None:
        try:
            with atomic():
                supplier = Supplier.objects.create(name=name, tax_id=tax_id)
        except IntegrityError:
            # Another confirmation filed the same tax ID a moment ago: that card is the supplier's.
            supplier = Supplier.objects.get(tax_id=tax_id)
        else:
            record_event(ctx, events.SUPPLIER_CREATED, {"id": str(supplier.pk)})
    expense.supplier = supplier


def _take_number(year: int) -> int:
    RegistryCounter.objects.bulk_create([RegistryCounter(year=year)], ignore_conflicts=True)
    counter = RegistryCounter.objects.get(year=year)
    counter.current_number = F("current_number") + 1
    counter.save(update_fields=["current_number"])
    return counter.current_number
