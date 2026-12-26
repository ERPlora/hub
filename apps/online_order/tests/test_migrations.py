"""Online orders' migrations go both ways: 0001 makes the table of the tables' codes, 0002 the tables of the orders a
table sends and their lines, 0003 who decided an order and when, 0004 the settings, 0005 the pickup orders, 0006 the
switch of orders ahead for pickup, 0007 the delivery zones with their postal codes and the switch of orders ahead for
delivery, 0008 the orders ahead for delivery with their address, postal code and charge, 0009 a line's quantity with
decimals and its unit, for a dish sold by a measure, 0011 the status of an order its customer cancelled, 0012 the key
of the attempt that sent an order and its digest, and going back undoes each.

They run on a business's own database, cloned from the template for the test, through the migrator's alias as
``migrate_hubs`` runs them.
"""

from django.db.migrations.executor import MigrationExecutor

from apps.whatsapp_inbox.tests.test_migrations import database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

TABLE = "online_order_tablecode"


def tables(database) -> set[str]:
    with database.cursor() as cursor:
        return set(database.introspection.table_names(cursor))


def test_0001_goes_back_and_forth(database):
    assert TABLE in tables(database)
    # None of the app's migrations: the shared ``migrate`` reads the models at its targets, and there are none.
    MigrationExecutor(database).migrate([("online_order", None)])
    assert TABLE not in tables(database)
    migrate(database, [("online_order", "0001_initial")])
    assert TABLE in tables(database)
    with database.cursor() as cursor:
        constraints = database.introspection.get_constraints(cursor, TABLE)
    unique = {tuple(found["columns"]) for found in constraints.values() if found["unique"] and not found["primary_key"]}
    assert {("table_id",), ("code",)} <= unique


ORDERS = {"online_order_order", "online_order_orderline"}


def test_0002_goes_back_and_forth(database):
    assert ORDERS <= tables(database)
    migrate(database, [("online_order", "0001_initial")])
    assert not ORDERS & tables(database)
    assert TABLE in tables(database)
    migrate(database, [("online_order", "0002_order")])
    assert ORDERS <= tables(database)


def columns(database, table: str) -> set[str]:
    with database.cursor() as cursor:
        return {column.name for column in database.introspection.get_table_description(cursor, table)}


def test_0003_goes_back_and_forth(database):
    decided = {"decided_by", "decided_at"}
    assert decided <= columns(database, "online_order_order")
    migrate(database, [("online_order", "0002_order")])
    assert not decided & columns(database, "online_order_order")
    migrate(database, [("online_order", "0003_order_decision")])
    assert decided <= columns(database, "online_order_order")


def test_0004_goes_back_and_forth(database):
    settings = "online_order_settings"
    assert settings in tables(database)
    migrate(database, [("online_order", "0003_order_decision")])
    assert settings not in tables(database)
    migrate(database, [("online_order", "0004_settings")])
    assert settings in tables(database)


def test_0005_goes_back_and_forth(database):
    pickup = {"channel", "customer_id", "pickup_at"}
    assert pickup <= columns(database, "online_order_order")
    migrate(database, [("online_order", "0004_settings")])
    assert not pickup & columns(database, "online_order_order")
    migrate(database, [("online_order", "0005_order_pickup")])
    assert pickup <= columns(database, "online_order_order")


def test_0006_goes_back_and_forth(database):
    assert "pickup_orders" in columns(database, "online_order_settings")
    migrate(database, [("online_order", "0005_order_pickup")])
    assert "pickup_orders" not in columns(database, "online_order_settings")
    migrate(database, [("online_order", "0006_settings_pickup_orders")])
    assert "pickup_orders" in columns(database, "online_order_settings")


def test_0007_goes_back_and_forth(database):
    zones = {"online_order_deliveryzone", "online_order_deliverypostalcode"}
    assert zones <= tables(database)
    assert "delivery_orders" in columns(database, "online_order_settings")
    migrate(database, [("online_order", "0006_settings_pickup_orders")])
    assert not zones & tables(database)
    assert "delivery_orders" not in columns(database, "online_order_settings")
    migrate(database, [("online_order", "0007_delivery_zones")])
    assert zones <= tables(database)
    assert "delivery_orders" in columns(database, "online_order_settings")
    with database.cursor() as cursor:
        constraints = database.introspection.get_constraints(cursor, "online_order_deliverypostalcode")
    unique = {tuple(found["columns"]) for found in constraints.values() if found["unique"] and not found["primary_key"]}
    assert ("postal_code",) in unique


def test_0008_goes_back_and_forth(database):
    delivery = {"address", "postal_code", "delivery_fee"}
    assert delivery <= columns(database, "online_order_order")
    migrate(database, [("online_order", "0007_delivery_zones")])
    assert not delivery & columns(database, "online_order_order")
    migrate(database, [("online_order", "0008_order_delivery")])
    assert delivery <= columns(database, "online_order_order")


def column_types(database, table: str) -> dict[str, str]:
    with database.cursor() as cursor:
        cursor.execute(
            "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = %s", [table]
        )
        return dict(cursor.fetchall())


def test_0009_goes_back_and_forth(database):
    line = "online_order_orderline"
    assert (column_types(database, line)["quantity"], "unit" in columns(database, line)) == ("numeric", True)
    migrate(database, [("online_order", "0008_order_delivery")])
    assert (column_types(database, line)["quantity"], "unit" in columns(database, line)) == ("smallint", False)
    migrate(database, [("online_order", "0009_line_measure")])
    assert (column_types(database, line)["quantity"], "unit" in columns(database, line)) == ("numeric", True)


def test_0011_goes_back_and_forth(database):
    """Only the status's choices change: no column does."""
    order = "online_order_order"
    migrate(database, [("online_order", "0011_order_cancelled_by_the_customer")])
    before = column_types(database, order)
    back = migrate(database, [("online_order", "0010_custom_data")])
    assert "cancelled" not in dict(back.get_model("online_order", "Order")._meta.get_field("status").choices)
    assert column_types(database, order) == before
    forth = migrate(database, [("online_order", "0011_order_cancelled_by_the_customer")])
    assert "cancelled" in dict(forth.get_model("online_order", "Order")._meta.get_field("status").choices)
    assert column_types(database, order) == before


def test_0012_goes_back_and_forth(database):
    attempt = {"attempt_key", "attempt_digest"}
    assert attempt <= columns(database, "online_order_order")
    migrate(database, [("online_order", "0011_order_cancelled_by_the_customer")])
    assert not attempt & columns(database, "online_order_order")
    migrate(database, [("online_order", "0012_order_attempt_key")])
    assert attempt <= columns(database, "online_order_order")
    with database.cursor() as cursor:
        constraints = database.introspection.get_constraints(cursor, "online_order_order")
    assert ("attempt_key",) in {tuple(found["columns"]) for found in constraints.values() if found["unique"]}
