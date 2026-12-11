"""Fixtures of the reports tests: contexts per role, people who sign what they ask, running an operation, and the report
every export test writes to a file.

Every test with the database runs as production does: inside business A's own database (``hub_a``, entered by
``in_business_a``). Business B (``hub_b``) has its own database beside it; a test of B asks for ``hub_b`` and enters it.
"""

import base64
import csv
import datetime as dt
import io

import pytest
from live.context import OperationContext, Scope
from live.meta import all_live_app_configs, permissions_for_role
from live.models import OutboxEvent
from live.operations import get

from PIL import Image

from apps.reports import exporting, sources
from apps.reports.models import Report
from apps.reports.schemas import SourceIn
from apps.sale.tests.conftest import make_user
from base.tenancy.tests.business import HOST, HUB_DB, HUB_DB_COMMITTED, A, B, factory_data, in_business_a

#: The marks, scopes and fixtures of the businesses' own databases (with the factory data a committed test that sells
#: plants again), and the users with a role on a host as Sales makes them, that these tests take from here.
__all__ = ["HOST", "HUB_DB", "HUB_DB_COMMITTED", "A", "B", "factory_data", "in_business_a", "make_user"]


def ctx_for(role: str = "hub_admin", scope: Scope = A, actor="tester", language: str = "en") -> OperationContext:
    """The context a caller with ``role`` on ``scope`` gets (permissions from the apps' AppConfig)."""
    return OperationContext(
        scope=scope, actor=actor, permissions=permissions_for_role(all_live_app_configs(), role), language=language
    )


def run(name: str, data: dict, ctx: OperationContext | None = None):
    """The operation ``name`` run with ``data`` as its input takes it, by default as an administrator of business A."""
    op = get(name)
    return op(ctx or ctx_for(), op.input.model_validate(data))


#: A report of all time: no period sets the dates of a source.
WHOLE_TIME = (None, None)


def ctx_with(*permissions: str) -> OperationContext:
    """Somebody of business A with exactly ``permissions``."""
    return OperationContext(scope=A, actor="tester", permissions=frozenset(permissions), language="en")


def read(key: str, ctx: OperationContext | None = None, period=WHOLE_TIME, **params) -> sources.SourceData:
    """The source ``key`` read with ``params``, by default as an administrator of business A and for all time."""
    return sources.read(ctx or ctx_for("hub_admin"), SourceIn(key=key, params=params), period)


def table(data: sources.SourceData) -> list[dict]:
    """The rows of a source's CSV, by their columns."""
    return list(csv.DictReader(io.StringIO(data.content)))


def outbox() -> list[str]:
    """The names of the events recorded, in order."""
    return list(OutboxEvent.objects.order_by("created_at", "id").values_list("name", flat=True))


def saved(title: str = "November", **fields) -> Report:
    """A report saved to the Reports page."""
    return Report.objects.create(title=title, saved_at=dt.datetime(2026, 11, 30, tzinfo=dt.UTC), **fields)


def person_ctx(user, role: str = "hub_admin", scope: Scope = A, language: str = "en") -> OperationContext:
    """The context of a signed-in person: what a report's draft and a block's result belong to."""
    return ctx_for(role, scope, actor=user, language=language)


@pytest.fixture
def ana(make_user):
    return make_user("ana", role="hub_admin")


@pytest.fixture
def marta(make_user):
    return make_user("marta", role="hub_manager")


# The report an export writes: a block with every kind of output, as the isolated function hands them back

#: When the report's blocks were calculated: 11:15 on the business's clock (Madrid).
CALCULATED_AT = dt.datetime(2026, 12, 2, 10, 15, tzinfo=dt.UTC)


def png() -> str:
    """A small red PNG, in base64."""
    buffer = io.BytesIO()
    Image.new("RGB", (40, 20), "red").save(buffer, format="PNG")
    return base64.b64encode(buffer.getvalue()).decode()


CHART = {"type": "chart", "kind": "bar", "title": "By weekday", "labels": ["Monday", "Tuesday"], "values": [300.25, 950]}
#: A chart whose code marked its values as amounts.
CHART_AMOUNTS = {**CHART, "format": "currency"}
TABLE = {
    "type": "table",
    "columns": ["Product", "Day", "At", "Paid", "Note"],
    "rows": [
        ["Espresso", "2026-11-03", "2026-11-03T09:30:00", True, '=HYPERLINK("x")'],
        ["Tea", None, None, False, None],
    ],
}
#: A table whose code marked its amounts and percentages, with what a calculation leaves of them.
AMOUNTS = {
    "type": "table",
    "columns": ["Method", "Amount", "Share"],
    "rows": [["Card", 665.6, 97.1], ["Cash", 19.8, None]],
    "formats": {"Amount": "currency", "Share": "percent"},
}
IMAGE = {"type": "image", "media_type": "image/png", "data": png()}
SALES = [
    {"type": "text", "text": "You sold 1,250.50."},
    {"type": "figure", "label": "Takings", "value": 1250.5, "format": "currency"},
    {"type": "figure", "label": "Tickets", "value": 48, "format": "number"},
    {"type": "figure", "label": "Card share", "value": 21, "format": "percent"},
    CHART,
    TABLE,
    IMAGE,
    {"type": "file", "name": "secret-ledger.xlsx", "media_type": "application/octet-stream", "data": ""},
]


def block(request: str, outputs: list[dict] | None = None, code: str = "") -> dict:
    """A block as the notebook reads it: with ``outputs``, calculated by whoever exports; without, never by them."""
    result = None
    if outputs is not None:
        result = {"status": "done", "outputs": outputs, "error": None, "calculated_at": CALCULATED_AT}
    return {"request": request, "code": code, "result": result}


def seen(blocks: list[dict], language: str = "en", **report) -> exporting.Seen:
    """November, this month, as Ana sees it in ``language``; ``report`` changes what it says of itself."""
    fields = {"title": "November", "period": "this_month", "period_from": None, "period_to": None, "blocks": blocks}
    return exporting.Seen({**fields, **report}, by="Ana", language=language, currency="EUR")
