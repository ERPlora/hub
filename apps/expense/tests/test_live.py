"""Live queries of the expense app: which events re-run which query, the balance also with Invoicing's."""

from live.live_registry import live_registry

from apps.expense import events
from apps.invoice.events import INVOICE_EVENTS
from base.events import CUSTOM_FIELD_EVENTS


def expense_queries():
    return {name: set(on) for name, on in live_registry.subscribable.items() if name.startswith("expense.")}


def test_the_registry_is_valid():
    assert live_registry.check() == []


def test_each_query_and_its_events():
    read_or_changed = {
        events.EXPENSE_READ,
        events.EXPENSE_UPDATED,
        events.EXPENSE_CONFIRMED,
        events.EXPENSE_DISCARDED,
        events.EXPENSE_PAID,
    }
    counted = {events.EXPENSE_CONFIRMED, events.EXPENSE_UPDATED, *events.SUPPLIER_EVENTS}
    sums = {events.EXPENSE_CONFIRMED, events.EXPENSE_UPDATED, events.EXPENSE_PAID, *INVOICE_EVENTS}
    assert expense_queries() == {
        "expense.expense.list": set(events.EXPENSE_EVENTS),
        "expense.expense.totals": set(events.EXPENSE_EVENTS),
        "expense.expense.get": read_or_changed | {events.SUPPLIER_UPDATED},
        "expense.expense.statuses": {
            events.EXPENSE_READ,
            events.EXPENSE_UPDATED,
            events.EXPENSE_CONFIRMED,
            events.EXPENSE_DISCARDED,
        },
        "expense.supplier.list": counted,
        "expense.supplier.get": counted | set(CUSTOM_FIELD_EVENTS),
        "expense.balance.summary": sums,
        "expense.balance.breakdown": sums,
        "expense.balance.payable": {events.EXPENSE_CONFIRMED, events.EXPENSE_UPDATED, events.EXPENSE_PAID},
        "expense.folder.list": {events.EXPENSE_CONFIRMED, events.EXPENSE_UPDATED},
        "expense.charge.list": {
            *events.BANK_EVENTS,
            events.EXPENSE_READ,
            events.EXPENSE_UPDATED,
            events.EXPENSE_CONFIRMED,
            events.EXPENSE_DISCARDED,
        },
        "expense.charge.summary": {
            *events.BANK_EVENTS,
            events.EXPENSE_READ,
            events.EXPENSE_UPDATED,
            events.EXPENSE_CONFIRMED,
            events.EXPENSE_DISCARDED,
        },
        "expense.statement.list": {
            events.STATEMENT_IMPORTED,
            events.STATEMENT_DELETED,
            events.STATEMENT_UPLOADED,
            events.STATEMENT_READ,
        },
        "expense.settings.get": {events.SETTINGS_UPDATED, *events.PERIOD_EMAIL_EVENTS, *events.EXPENSE_EVENTS},
    }


def test_an_upload_shows_in_the_list_and_never_re_runs_the_balance():
    affected = live_registry.affected([events.EXPENSE_UPLOADED])
    assert "expense.expense.list" in affected
    assert "expense.balance.summary" not in affected


def test_an_invoice_issued_re_runs_the_balance():
    assert live_registry.affected([INVOICE_EVENTS[0]]) >= {"expense.balance.summary", "expense.balance.breakdown"}
