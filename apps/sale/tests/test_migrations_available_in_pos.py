"""Migration 0024 of the sale app, both ways, on a business's own database that already has its methods and has charged
with them, through the migrator's alias as ``migrate_hubs`` runs it. Forward, the till offers every method it offered;
back, the column goes and the methods stay as they were, also the one the till did not offer."""

from apps.sale.tests.test_migrations_bill_printed_at import APP
from apps.sale.tests.test_migrations_payment_extra import tender
from apps.whatsapp_inbox.tests.test_migrations import columns, database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

BEFORE = [(APP, "0023_order_source_online")]
AFTER = [(APP, "0024_paymentmethod_available_in_pos")]
TABLE = "sale_paymentmethod"
COLUMN = "available_in_pos"


def methods(state, database):
    return state.get_model(APP, "PaymentMethod").objects.using(database.alias)


def stored(state, database) -> dict:
    """Every column but the mark of every method, by its id."""
    names = [field.attname for field in state.get_model(APP, "PaymentMethod")._meta.concrete_fields if field.name != COLUMN]
    return {row["id"]: row for row in methods(state, database).values(*names)}


def offered(state, database) -> dict[str, bool]:
    return dict(methods(state, database).values_list("name", COLUMN))


def test_every_method_a_business_has_is_offered_with_0024_and_stays_as_it_was_with_its_reverse(database):
    old = migrate(database, BEFORE)
    methods(old, database).create(name="Bizum", type="other", sort_order=30)
    methods(old, database).create(name="Cheque", type="other", is_active=False)
    methods(old, database).filter(type="card").update(name="Datáfono")
    charged = tender(old, database, 1, tendered=5000, change=500)
    had = stored(old, database)
    assert COLUMN not in columns(database, TABLE)

    new = migrate(database, AFTER)
    assert offered(new, database) == {"Cash": True, "Datáfono": True, "Bizum": True, "Cheque": True}
    assert stored(new, database) == had
    hidden = methods(new, database).create(name="Online payment", type="other", available_in_pos=False)
    # The code of before, still running while the deploy migrates, adds a method without naming the column.
    methods(old, database).create(name="Voucher", type="other")
    assert {name for name, shown in offered(new, database).items() if not shown} == {"Online payment"}
    kept = stored(new, database)

    back = migrate(database, BEFORE)
    assert COLUMN not in columns(database, TABLE)
    assert stored(back, database) == kept and hidden.pk in kept
    [payment] = back.get_model(APP, "SalePayment").objects.using(database.alias).all()
    assert (payment.pk, payment.method.name) == (charged.pk, "Cash")

    again = migrate(database, AFTER)
    assert set(offered(again, database).values()) == {True}
