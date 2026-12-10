"""Migrations of Gastos.

0007: a charge matched with an expense before matching marked expenses as paid pays its expense now, and remembers it
did, so that letting go of it takes the payment back; an expense already paid is left as it is. Backwards nothing
changes: the payments stay.

The function of the ``RunPython`` is called the way the migration runs it, with the app registry and a schema editor
whose connection is business A's own database, inside the test's transaction.
"""

from importlib import import_module

from django.apps import apps as global_apps
from django.db import connections

from apps.expense.tests.conftest import HUB_DB, make_charge, make_expense
from base.tenancy.context import current_alias

MIGRATION = import_module("apps.expense.migrations.0007_pay_matched_charges")


class _SchemaEditor:
    @property
    def connection(self):
        return connections[current_alias()]


def state(expense, charge):
    expense.refresh_from_db()
    charge.refresh_from_db()
    return expense.paid, charge.marked_paid


@HUB_DB
def test_a_charge_matched_before_pays_its_expense_and_remembers_it():
    expense = make_expense(total=12100, paid=False)
    charge = make_charge(amount=12100, expense=expense)
    MIGRATION.forwards(global_apps, _SchemaEditor())
    assert state(expense, charge) == (True, True)


@HUB_DB
def test_an_expense_paid_by_hand_and_a_charge_without_expense_are_left_as_they_are():
    by_hand = make_expense(total=900, paid=True)
    charge = make_charge(amount=900, expense=by_hand)
    alone = make_charge(amount=500)
    MIGRATION.forwards(global_apps, _SchemaEditor())
    assert state(by_hand, charge) == (True, False)
    alone.refresh_from_db()
    assert (alone.expense_id, alone.marked_paid) == (None, False)
