"""Changing an expense by hand, marking it as paid, and the one way its data are written, which the reading uses too:
only what is given changes, and with tax lines the total is worked out from them, never taken as said."""

from django.utils import translation
from live.context import OperationContext
from live.operations import operation
from live.outbox import record_event

from apps.expense import assistant_card, events
from apps.expense.models import Expense, ExpenseTaxLine
from apps.expense.queries.expenses import MANAGE, detail, find_expense
from apps.expense.schemas import ExpenseOut, ExpensePatchIn, ExpenseRefIn
from apps.expense.services.confirmation import file_supplier, refuse_missing, refuse_while_reading

#: The data written as given; a text sent empty is cleared and so is an amount (to 0).
TEXTS = ("supplier_name", "supplier_tax_id", "number", "category")
AMOUNTS = ("withholding_amount", "total")
#: Cleared when sent empty.
NULLABLE = ("issue_date", "withholding_rate", "due_date")
#: Left as they are when sent empty: they always have a value.
REQUIRED = ("kind", "paid")
WRITTEN = (*TEXTS, *AMOUNTS, *NULLABLE, *REQUIRED)


@operation(
    "expense.expense.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=MANAGE,
    input=ExpensePatchIn,
    output=ExpenseOut,
    expose_api=True,
    ai={
        "description": "Changes a received invoice or receipt by its id, only in what is sent; with a VAT breakdown "
        "(per rate: its base, the rate and its VAT, in cents), the amount due is worked out from it. A confirmed one "
        "keeps its place in the register.",
        "risk": "normal",
        "check": "expense.expense.get",
        "items": {"vat_breakdown": assistant_card.vat_breakdown},
        "asks": {
            "en": ("change the category of that expense to rent", "correct the date of that expense, it is from 14 March"),
            "es": ("cambia la categoría de ese gasto a alquiler", "corrige la fecha de ese gasto, es del 14 de marzo"),
        },
    },
)
def update(ctx: OperationContext, data: ExpensePatchIn) -> dict:
    """Changes a received invoice or receipt by its id, only in the data sent; a date or a rate sent empty is cleared. With
    a VAT breakdown (per rate, its base, rate and VAT in cents) the total is worked out from it. One still being read is
    refused, and a confirmed one keeps its place in the register."""
    expense = find_expense(data.id, lock=True)
    refuse_while_reading(ctx, expense)
    if not write(expense, data.model_dump(exclude_unset=True, exclude={"id"})):
        return detail(expense)
    if expense.status == Expense.Status.CONFIRMED:
        with translation.override(ctx.language):
            refuse_missing(expense)
        file_supplier(ctx, expense)
    expense.save()
    record_event(ctx, events.EXPENSE_UPDATED, {"id": str(expense.pk)})
    return detail(expense)


@operation(
    "expense.expense.mark_paid",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=MANAGE,
    input=ExpenseRefIn,
    output=ExpenseOut,
    expose_api=True,
    ai={
        "description": "Settles a received invoice or receipt by its id: it no longer counts as owed. One already "
        "settled stays as it is.",
        "risk": "normal",
        "check": "expense.expense.get",
        "asks": {
            "en": ("I already paid that expense", "the electricity expense has been paid"),
            "es": ("ya he pagado ese gasto", "el gasto de la luz ya está pagado"),
        },
    },
)
def mark_paid(ctx: OperationContext, data: ExpenseRefIn) -> dict:
    """Marks a received invoice or receipt as paid, by its id: it no longer counts as owed to the supplier. One already
    paid stays as it is, and one still being read is refused."""
    expense = find_expense(data.id, lock=True)
    refuse_while_reading(ctx, expense)
    if not expense.paid:
        expense.paid = True
        expense.save(update_fields=["paid", "updated_at"])
        record_event(ctx, events.EXPENSE_PAID, {"id": str(expense.pk)})
    return detail(expense)


def write(expense: Expense, given: dict) -> bool:
    """Writes the data ``given`` on ``expense`` (its tax lines saved at once; the rest, on ``expense.save()``); whether
    anything changed."""
    changed = False
    for field in (field for field in WRITTEN if field in given):
        stored = _stored(field, given[field])
        if (stored is not None or field not in REQUIRED) and getattr(expense, field) != stored:
            setattr(expense, field, stored)
            changed = True
    if given.get("vat_breakdown") is not None:
        changed = _write_lines(expense, given["vat_breakdown"]) or changed
    return _recount(expense) or changed


def _stored(field: str, value):
    if value is None and field in TEXTS:
        return ""
    if value is None and field in AMOUNTS:
        return 0
    return value.strip() if isinstance(value, str) else value


def _write_lines(expense: Expense, lines: list[dict]) -> bool:
    kept = [(line.base, line.rate, line.tax) for line in expense.tax_lines.all()]
    if kept == [(line["base"], line["rate"], line["tax"]) for line in lines]:
        return False
    expense.tax_lines.all().delete()
    ExpenseTaxLine.objects.bulk_create(
        ExpenseTaxLine(expense=expense, base=line["base"], rate=line["rate"], tax=line["tax"], position=position)
        for position, line in enumerate(lines)
    )
    return True


def _recount(expense: Expense) -> bool:
    """With tax lines, the total is their bases and taxes less the withholding."""
    lines = list(expense.tax_lines.values_list("base", "tax"))
    if not lines:
        return False
    total = sum(base + tax for base, tax in lines) - expense.withholding_amount
    if expense.total == total:
        return False
    expense.total = total
    return True
