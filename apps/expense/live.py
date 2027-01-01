"""Live queries of the expense app and the events that re-run them after the COMMIT."""

from live.live_registry import live

from apps.expense.events import (
    BANK_EVENTS,
    EXPENSE_CONFIRMED,
    PERIOD_EMAIL_EVENTS,
    SETTINGS_UPDATED,
    EXPENSE_DISCARDED,
    EXPENSE_EVENTS,
    EXPENSE_PAID,
    EXPENSE_READ,
    EXPENSE_UPDATED,
    STATEMENT_DELETED,
    STATEMENT_IMPORTED,
    STATEMENT_READ,
    STATEMENT_UPLOADED,
    SUPPLIER_EVENTS,
    SUPPLIER_UPDATED,
)
from apps.invoice.events import INVOICE_EVENTS
from base.events import CUSTOM_FIELD_EVENTS

live("expense.expense.list", on=EXPENSE_EVENTS)
live("expense.expense.totals", on=EXPENSE_EVENTS)
# What the list follows of the files it just uploaded: each reading that ends, starts again or is discarded.
live("expense.expense.statuses", on=[EXPENSE_READ, EXPENSE_UPDATED, EXPENSE_CONFIRMED, EXPENSE_DISCARDED])
# An expense's possible duplicates change with the others read, changed, confirmed or discarded; its supplier, by name.
live(
    "expense.expense.get",
    on=[EXPENSE_READ, EXPENSE_UPDATED, EXPENSE_CONFIRMED, EXPENSE_DISCARDED, EXPENSE_PAID, SUPPLIER_UPDATED],
)
live("expense.supplier.list", on=[EXPENSE_CONFIRMED, EXPENSE_UPDATED, *SUPPLIER_EVENTS])
live("expense.supplier.get", on=[EXPENSE_CONFIRMED, EXPENSE_UPDATED, *SUPPLIER_EVENTS, *CUSTOM_FIELD_EVENTS])
# Only a confirmed expense counts: a discarded one never was.
live("expense.balance.summary", on=[EXPENSE_CONFIRMED, EXPENSE_UPDATED, EXPENSE_PAID, *INVOICE_EVENTS])
live("expense.balance.breakdown", on=[EXPENSE_CONFIRMED, EXPENSE_UPDATED, EXPENSE_PAID, *INVOICE_EVENTS])
live("expense.balance.payable", on=[EXPENSE_CONFIRMED, EXPENSE_UPDATED, EXPENSE_PAID])
live("expense.folder.list", on=[EXPENSE_CONFIRMED, EXPENSE_UPDATED])
# A charge shows the supplier and the number of its expense, read or corrected later.
live("expense.charge.list", on=[*BANK_EVENTS, EXPENSE_READ, EXPENSE_UPDATED, EXPENSE_CONFIRMED, EXPENSE_DISCARDED])
live("expense.charge.summary", on=[*BANK_EVENTS, EXPENSE_READ, EXPENSE_UPDATED, EXPENSE_CONFIRMED, EXPENSE_DISCARDED])
live("expense.statement.list", on=[STATEMENT_IMPORTED, STATEMENT_DELETED, STATEMENT_UPLOADED, STATEMENT_READ])
# The settings with the next and the last sending to the accountant, and how many expenses the reminder counts now.
live("expense.settings.get", on=[SETTINGS_UPDATED, *PERIOD_EMAIL_EVENTS, *EXPENSE_EVENTS])
