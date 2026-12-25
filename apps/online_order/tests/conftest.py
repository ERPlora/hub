"""Fixtures of the online order tests: contexts per role and scope, and the room they start from.

The tables are made straight on Tables' models (``make_zone``, ``make_table``), as Tables' own tests make them: what is
under test is this app's operations, which read the tables through Tables' operations.

Every test with the database runs as production does: inside business A's own database (``hub_a``, entered by
``in_business_a``). Business B (``hub_b``) has its own database beside it; a test of B asks for ``hub_b`` and enters it.
"""

import datetime as dt

import pytest
from django.utils import timezone
from live.context import OperationContext, Scope
from live.meta import all_live_app_configs, permissions_for_role
from live.operations import Operation, get

from apps.combo.tests.conftest import make_combo, make_group, make_option, make_product
from apps.flow.tests.test_relay import listen
from apps.modifier.tests.conftest import group as modifier_group
from apps.modifier.tests.conftest import link as modifier_link
from apps.modifier.tests.conftest import option as modifier_option
from apps.sale.tests.conftest import db_dsn, make_user, night_elsewhere
from apps.table.tests.conftest import make_table, make_zone
from base.business import business_zone
from base.tenancy.tests.business import HOST, HUB_DB, HUB_DB_COMMITTED, A, B, in_business_a

PUBLIC = "online_order.public"

__all__ = [
    "B", "HOST", "HUB_DB", "HUB_DB_COMMITTED", "db_dsn", "in_business_a", "listen", "make_table", "make_user",
    "make_zone", "night_elsewhere",
]


def ctx_for(
    role: str | None = "hub_admin",
    scope: Scope = A,
    *,
    permissions: set[str] | None = None,
    request=None,
) -> OperationContext:
    """The context a person with ``role`` on ``scope`` gets (owner and admin: every declared permission, as
    base.permissions; the others what each app's ``role_permissions`` gives them), or exactly ``permissions``."""
    configs = all_live_app_configs()
    if permissions is None:
        if role in ("hub_owner", "hub_admin"):
            permissions = {permission for config in configs for permission in config.permissions}
        else:
            permissions = permissions_for_role(configs, role) if role else set()
    return OperationContext(scope=scope, actor="tester", permissions=frozenset(permissions), request=request)


def run(name: str, data: dict | None = None, ctx: OperationContext | None = None):
    """Runs the operation ``name`` with ``data`` as its input, validated as a route would."""
    op = get(name)
    return op(ctx or ctx_for(), op.input.model_validate(data or {}))


def visitor():
    """Nobody signed in, holding the page's permission and nothing more, as the door runs it."""
    return ctx_for(None, permissions={PUBLIC})


def employee(scope: Scope = A) -> OperationContext:
    """Whoever serves the tables: what an employee holds, as the roles give it."""
    return ctx_for("hub_employee", scope)


def week(open_all_day: bool = True, *, hours: tuple[str, str] = ("00:00", "00:00")) -> None:
    """Every day of the business's usual week open from ``hours[0]`` to ``hours[1]`` (all day by default), or closed."""
    intervals = [{"open_time": hours[0], "close_time": hours[1]}] if open_all_day else []
    for weekday in range(7):
        run(
            "schedule.week.set_day",
            {"weekday": weekday, "is_closed": not open_all_day, "intervals": intervals},
            ctx_for("hub_owner"),
        )


@pytest.fixture
def noon(monkeypatch):
    """Today at noon on the business's clock, as now."""
    moment = dt.datetime.combine(dt.date(2026, 12, 2), dt.time(12, 0), tzinfo=business_zone())
    monkeypatch.setattr(timezone, "now", lambda: moment)
    return moment


@pytest.fixture
def pickup_on():
    """Orders ahead for pickup turned on in business A, as its owner does in the settings."""
    run("online_order.settings.update", {"pickup_orders": True})


@pytest.fixture
def delivery_on():
    """Orders ahead for delivery turned on in business A, as its owner does in the settings."""
    run("online_order.settings.update", {"delivery_orders": True})


def send(code: str, *lines: dict):
    """The order the phone of the table whose QR carries ``code`` sends."""
    return run("online_order.public.send", {"code": code, "lines": list(lines)}, visitor())


def dish(product, quantity: int | str = 1, **more) -> dict:
    """A line of an order: ``quantity`` of ``product``, with ``more`` (its options, its note)."""
    return {"product_id": str(product.id), "quantity": quantity, **more}


#: Where the delivery orders of the tests go.
ADDRESS = "Calle Mayor 3, 2.º B"


def delivery_details(**more) -> dict:
    """Ana García's delivery to ``ADDRESS``, 28001, today at 13:30, with ``more`` changed."""
    return {"name": "Ana García", "phone": "600111222", "address": ADDRESS, "postal_code": "28001", "time": "13:30", **more}


def deliver(*lines: dict, **more):
    """The delivery order the order-ahead page sends with ``lines``, to ``delivery_details(**more)``."""
    return run("online_order.public.send", {"lines": list(lines), "delivery": delivery_details(**more)}, visitor())


@pytest.fixture
def centre():
    """Delivers to 28001 and 28002 for 2,50 €, when the dishes come to 10,00 € at least."""
    return make_delivery_zone("Centre", "28001", "28002", min_order=1000, delivery_fee=250)


def events(name: str) -> list[dict]:
    """The payloads of the events ``name`` in the outbox, oldest first."""
    from live.models import OutboxEvent

    return list(OutboxEvent.objects.filter(name=name).order_by("id").values_list("payload", flat=True))


def linked_customer(check):
    """The customer Customers has on the check ``check`` of Sales, or ``None``."""
    return run("customer.order.customer", {"order_id": str(check.id)}, employee()).customer_id


def make_delivery_zone(name: str, *codes: str, min_order: int = 0, delivery_fee: int = 0):
    """A delivery zone with ``codes`` as its postal codes, made straight on the models."""
    from apps.online_order.models import DeliveryPostalCode, DeliveryZone

    zone = DeliveryZone.objects.create(name=name, min_order=min_order, delivery_fee=delivery_fee)
    DeliveryPostalCode.objects.bulk_create(DeliveryPostalCode(zone=zone, postal_code=code) for code in codes)
    return zone


def regenerate(table, scope=A) -> str:
    return run("online_order.qr_code.regenerate", {"id": str(table.id)}, ctx_for(scope=scope)).code


@pytest.fixture
def two_tables_4():
    """Table 4 in the Terrace and in the Dining room, table 7 only in the Terrace."""
    terrace, dining = make_zone("Terrace"), make_zone("Dining room")
    return {"t4": make_table("4", terrace), "d4": make_table("4", dining), "t7": make_table("7", terrace)}


@pytest.fixture
def table_code() -> str:
    return regenerate(make_table("4", make_zone("Terrace")))


@pytest.fixture
def dishes():
    from apps.inventory.models import Category, ProductCategory

    starters = Category.objects.create(name="Starters", slug="starters", order=0)
    drinks = Category.objects.create(name="Drinks", slug="drinks", order=1)
    croquettes = make_product(
        "Croquettes", price=750, sku="CRO", cost=200, description="Six, of ham", allergens=["gluten", "milk"]
    )
    cola = make_product("Cola", price=250, sku="COLA", cost=90)
    staff_meal = make_product("Staff meal", price=500, sku="STAFF", show_on_website=False)
    gone = make_product("Gone", price=100, sku="GONE", is_sold_out=True)
    ProductCategory.objects.create(product=croquettes, category=starters)
    ProductCategory.objects.create(product=cola, category=drinks)
    ProductCategory.objects.create(product=staff_meal, category=starters)
    ProductCategory.objects.create(product=gone, category=starters)
    return {"croquettes": croquettes, "cola": cola, "staff_meal": staff_meal, "gone": gone}


@pytest.fixture
def aioli(dishes):
    """A sauce the croquettes may take, for 0,50 € more."""
    modifier_group("Sauces", min_choices=0, max_choices=2)
    sauce = modifier_option("Sauces", "Aioli", price_delta=50)
    modifier_link("Sauces", product_id=str(dishes["croquettes"].id))
    return sauce


def make_product_named(name: str, price: int):
    """A dish only a set menu offers: it is not shown on its own on the menu."""
    return make_product(name, price=price, sku=name.upper()[:4], show_on_website=False)


@pytest.fixture
def menu_of_the_day():
    """«Menu of the day», 13,50 €: Starters (lentils) and Mains (hake +2 €, omelette), one of each."""
    combo = make_combo("Menu of the day", price=1350)
    starters = make_group(combo, "Starters", min_choices=1, max_choices=1)
    mains = make_group(combo, "Mains", min_choices=1, max_choices=1)
    lentils = make_option(starters, make_product_named("Lentils", 700))
    hake = make_option(mains, make_product_named("Hake", 1400), price_delta=200)
    make_option(mains, make_product_named("Omelette", 900))
    return combo, lentils, hake


@pytest.fixture
def spy_operations(monkeypatch):
    """Called, records from then on each operation run, by its name and kind, in the list it returns."""

    def start() -> list[tuple[str, str]]:
        called = []
        real = Operation.__call__

        def spy(self, ctx, data):
            called.append((self.name, self.kind))
            return real(self, ctx, data)

        monkeypatch.setattr(Operation, "__call__", spy)
        return called

    return start


@pytest.fixture
def held_permissions(monkeypatch):
    """Called, records from then on what each operation run first holds, by its name, in the dict it returns."""

    def start() -> dict[str, frozenset[str]]:
        held = {}
        real = Operation.__call__

        def spy(self, ctx, data):
            held.setdefault(self.name, frozenset(ctx.permissions))
            return real(self, ctx, data)

        monkeypatch.setattr(Operation, "__call__", spy)
        return held

    return start
