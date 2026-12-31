"""Fixtures of the sales order tests: contexts per role, the catalog and the customers an order is taken from.

What Sales orders reads of other apps (customers, products, prices, taxes, invoices) is made with those apps' own
operations, as a business makes it: what is under test is this app's operations, which read and write them by name.

Every test with the database runs inside business A's own database (``hub_a``, entered by ``in_business_a``); a test of
business B asks for ``hub_b`` and enters it.
"""

import datetime as dt
from dataclasses import dataclass

import pytest
from django.utils import timezone
from live.context import OperationContext, Scope, system_context
from live.meta import all_live_app_configs, permissions_for_role
from live.operations import get

from base.tenancy.tests.business import HOST, HUB_DB, HUB_DB_COMMITTED, A, B, in_business_a

__all__ = ["HOST", "HUB_DB", "HUB_DB_COMMITTED", "A", "B", "in_business_a"]


def ctx_for(role: str = "hub_admin", scope: Scope = A, *, actor: str = "tester", language: str = "en") -> OperationContext:
    """The context a person with ``role`` on ``scope`` gets: the owner and the admin, every declared permission; the
    others, what each app's ``role_permissions`` gives them."""
    configs = all_live_app_configs()
    if role in ("hub_owner", "hub_admin"):
        permissions = {permission for config in configs for permission in config.permissions}
    else:
        permissions = permissions_for_role(configs, role)
    return OperationContext(scope=scope, actor=actor, permissions=frozenset(permissions), language=language)


def run(name: str, data: dict | None = None, ctx: OperationContext | None = None):
    """Runs the operation ``name`` with ``data`` as its input, validated as a route would."""
    op = get(name)
    return op(ctx or ctx_for(), op.input.model_validate(data or {}))


def product(name: str, sku: str, price: int, *, tax: str = "product.generic", **fields):
    """A product of the catalog, made with Inventory's own create."""
    return run(
        "inventory.product.create",
        {"name": name, "sku": sku, "price": price, "tax_category_key": tax, **fields},
    )


def customer(name: str, **fields):
    """A customer card, made with Customers' own create."""
    return run("customer.customer.create", {"name": name, **fields})


def prices_with_tax(included: bool) -> None:
    """Sales' «Prices include VAT», which says how the catalog's prices are read."""
    run("sale.settings.update", {"default_tax_included": included}, system_context(A))


@dataclass
class Shop:
    """A drinks and food distributor: its catalog by the box (net prices), a product sold by weight and two bars."""

    beer: object
    cola: object
    water: object
    loin: object
    plaza: object
    arcos: object
    group: object
    price_list: object


@pytest.fixture
def shop() -> Shop:
    prices_with_tax(False)
    beer = product("Cerveza rubia caja 24 × 33 cl", "CER-01", 1680, initial_stock="140")
    cola = product("Refresco de cola caja 24 × 33 cl", "REF-01", 1440, initial_stock="90")
    water = product("Agua mineral caja 24 × 50 cl", "AGU-01", 690, tax="product.reduced", initial_stock="210")
    loin = product(
        "Lomo de cerdo caja", "LOM-01", 810, tax="product.reduced", unit="kg", box_weight="5", initial_stock="160"
    )
    group = run("customer.group.create", {"name": "Hostelería"})
    price_list = run(
        "pricing.price_list.create",
        {"code": "HOST", "name": "Tarifa Hostelería", "customer_group_id": str(group.id), "tax_included": False},
    )
    run("pricing.price_item.add", {"price_list_id": str(price_list.id), "product": "CER-01", "price": 1596})
    plaza = customer("Bar La Plaza", tax_id="B46123451", address="Plaza Mayor 1", city="Valencia")
    run("customer.customer.set_groups", {"id": str(plaza.id), "group_ids": [str(group.id)]})
    arcos = customer("Bar Los Arcos", tax_id="B46778890", address="Calle Arcos 3", city="Torrent")
    return Shop(beer, cola, water, loin, plaza, arcos, group, price_list)


@pytest.fixture
def thursday(monkeypatch):
    """Thursday 10 December 2026 at noon in Madrid."""
    monkeypatch.setattr(timezone, "now", lambda: dt.datetime(2026, 12, 10, 11, 0, tzinfo=dt.UTC))


@pytest.fixture
def issuer():
    """The business's tax identity, so Invoicing can issue (Invoicing → Issuer)."""
    return run(
        "invoice.issuer.update",
        {
            "legal_name": "Distribuciones Levante SL",
            "tax_id": "B12345674",
            "address": "Polígono Sur 7",
            "postal_code": "46001",
            "city": "Valencia",
            "province": "Valencia",
        },
    )


def lines(*pairs) -> list[dict]:
    """``(product, boxes)`` or ``(product, boxes, discount)`` as an order's lines."""
    return [
        {"product_id": str(each[0].id), "boxes": each[1], **({"discount": str(each[2])} if len(each) > 2 else {})}
        for each in pairs
    ]


def take(customer_card, *pairs, ctx: OperationContext | None = None, **more):
    """An order saved for ``customer_card`` with ``pairs`` as its lines."""
    return run("sales_order.order.create", {"customer_id": str(customer_card.id), "lines": lines(*pairs), **more}, ctx)
