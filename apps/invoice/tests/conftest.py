"""Fixtures of the invoice tests: contexts per role and scope, users with a role on a host, and the real
apps invoice works with (tax's factory catalogue, inventory's products, customer's cards, sale's charges,
refunds and voids) — made through their own operations, never by hand: no mocks.

Every test with the database runs as production does: inside business A's own database (``hub_a`` of the root
conftest, entered with ``use_hub``), nothing falling back on control's. Business B (``hub_b``) has its own database
beside it; a test of B asks for ``hub_b`` and enters it.

``deliver(name)`` hands the newest ``name`` event of the outbox to Invoicing's real reaction
(``apps.invoice.events.react``), as the worker's outbox relay does.
"""

import pytest
from django.contrib.auth import get_user_model
from django.db import connections
from django.utils import timezone, translation
from live.context import OperationContext, Scope, system_context
from live.meta import all_live_app_configs, permissions_for_role
from live.operations import get
from psycopg.conninfo import make_conninfo
from pydantic import ValidationError

from base import assistant
from base.models import Membership
from base.permissions import access_for
from base.tenancy.tests.business import HUB_DB, HUB_DB_COMMITTED, A, B, factory_data, in_business_a
from base.tenancy.tests.concurrency import hub_staff, plan_with_room


def in_hubs(test):
    """A test made by one of ``base.tests.test_assistant_asks``' factories, run in the businesses' own databases: its
    ``django_db`` mark becomes :data:`HUB_DB`."""
    test.pytestmark = [HUB_DB.mark if mark.name == "django_db" else mark for mark in test.pytestmark]
    return test


ISSUER = {
    "legal_name": "Peluquería Ana SL",
    "tax_id": "B12345674",
    "address": "Calle Mayor 1",
    "postal_code": "28001",
    "city": "Madrid",
    "province": "Madrid",
}


def ctx_for(
    role: str = "hub_admin",
    scope: Scope = A,
    actor: str = "tester",
    language: str = "en",
) -> OperationContext:
    """The context a user with ``role`` on ``scope`` gets (owner and admin: every declared permission)."""
    configs = all_live_app_configs()
    if role in ("hub_owner", "hub_admin"):
        permissions = frozenset(p for config in configs for p in config.permissions)
    else:
        permissions = permissions_for_role(configs, role)
    return OperationContext(
        scope=scope, actor=actor, permissions=permissions, language=language
    )


def ctx_with(*permissions: str, actor: str = "tester", language: str = "en") -> OperationContext:
    """Somebody of business A holding exactly ``permissions``, as a role of the business's own may."""
    return OperationContext(scope=A, actor=actor, permissions=frozenset(permissions), language=language)


def fields(error: ValidationError) -> set[str]:
    return {".".join(str(part) for part in item["loc"]) for item in error.errors()}


def run(name: str, data: dict | None = None, ctx: OperationContext | None = None):
    """Runs the operation ``name`` with ``data`` as its input (validated as a route would)."""
    op = get(name)
    return op(ctx or ctx_for(), op.input.model_validate(data or {}))


def deliver(name: str, scope: Scope = A):
    """Hands the newest ``name`` event of the outbox to Invoicing, as the relay will."""
    from live.models import OutboxEvent

    from apps.invoice import events

    event = OutboxEvent.objects.filter(name=name).order_by("-created_at", "-id").first()
    assert event is not None, f"no {name} in the outbox"
    return events.react(scope, event.name, event.payload)


@pytest.fixture(autouse=True)
def english():
    """Each test starts in English: a request of an earlier test may have left another language."""
    with translation.override("en"):
        yield


@pytest.fixture
def today():
    """The business day the test runs on, taken when it runs as the operations take it: a date taken at import
    is the day of the collection, and a run that crosses midnight would compare it with the next one
    (``tests/test_guardrails.py``, ``clock_at_import``)."""
    return timezone.localdate()


@pytest.fixture
def at(monkeypatch, in_business_a):
    """``at((zone, instant))``: business A in ``zone``, its clock stopped at ``instant``."""

    def move(moment):
        zone, instant = moment
        monkeypatch.setattr(timezone, "now", lambda: instant)
        monkeypatch.setattr(in_business_a, "timezone", zone)

    return move


@pytest.fixture
def make_user(db):
    def make(
        username: str = "ana",
        *,
        host: str | None = A.key,
        role: str = Membership.Role.ADMIN,
    ):
        user = get_user_model().objects.create_user(username=username, password="pw")
        if host is not None:
            Membership.objects.create(user=user, host=host, role=role)
        return user

    return make


@pytest.fixture
def catalog_of(make_user):
    """``catalog_of(role, language)``: the real catalogue of the assistant of a person of business A with ``role``, who
    asks in ``language`` (one person per role)."""
    users = {}

    def of(role: str, language: str):
        if role not in users:
            users[role] = make_user(f"asker-{role}", role=role)
        user = users[role]
        ctx = OperationContext(scope=A, actor=user, permissions=access_for(user, A), language=language)
        return assistant.tools.catalog(ctx)

    return of


@pytest.fixture
def issuer(db):
    """The business's tax identity, set up as the owner would (Invoicing → Issuer)."""
    return run("invoice.issuer.update", ISSUER)


@pytest.fixture
def product(db):
    """``product(name, sku, price, tax_category_key, **more)``: an inventory product, made by inventory."""

    def make(
        name="Shampoo",
        sku="SHA",
        price=1210,
        tax_category_key="product.generic",
        **more,
    ):
        data = {
            "name": name,
            "sku": sku,
            "price": price,
            "tax_category_key": tax_category_key,
            **more,
        }
        return run("inventory.product.create", data, system_context(A))

    return make


@pytest.fixture
def customer(db):
    """``customer(name, **more)``: a customer card, made by customer."""

    def make(name="Ana López", **more):
        return run(
            "customer.customer.create", {"name": name, **more}, system_context(A)
        )

    return make


@pytest.fixture
def charge(db):
    """``charge(key, lines, **more)``: a sale charged by card through the till's own operation."""

    def make(key="inv-sale-0001", lines=None, **more):
        data = {
            "idempotency_key": key,
            "lines": lines if lines is not None else [{"product": "SHA"}],
            "payments": [{"method": "card"}],
            **more,
        }
        return run("sale.sale.complete", data)

    return make


@pytest.fixture
def equivalence_surcharge(db):
    """The equivalence surcharge of Spain's generic products, 5.2 % beside their 21 % VAT, as Taxes keeps it."""
    from apps.tax.models import TaxRule

    root = TaxRule.objects.get(category__key="product.generic", country_code="ES", parent__isnull=True)
    return run(
        "tax.rule.create",
        {
            "country_code": "ES",
            "tax_category_key": "product.generic",
            "rate_pct": "5.2",
            "tax_type": "surcharge",
            "parent_id": str(root.id),
            "component_label": "Recargo de equivalencia",
        },
    )


@pytest.fixture
def db_dsn(django_db_setup):
    """DSN of control's test database, where a live stream listens for a business's notices."""
    params = connections["default"].settings_dict
    return make_conninfo(
        dbname=params["NAME"],
        user=params["USER"],
        password=params["PASSWORD"],
        host=params["HOST"],
        port=params["PORT"],
    )
