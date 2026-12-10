"""Fixtures of the expense tests: contexts per role, an operation runner, the file store in memory, the worker's pass
and builders of the expenses a test starts from (straight to the models: the operations are under test).

Every test with the database runs as production does: inside business A's own database (``hub_a``, entered by
``in_business_a``). Business B (``hub_b``) has its own database beside it; a test of B asks for ``hub_b`` and enters it.
The builders import the models lazily, so that the tests of apps.py still collect while models.py does not exist.
"""

import base64
import datetime as dt
import io

import pypdfium2 as pdfium
import pytest
from django.core.files.storage import storages
from django.utils import timezone, translation
from live.context import OperationContext, Scope, system_context
from live.operations import get

from base.permissions import permissions_of_role
from base.tenancy.tests.business import HOST, HUB_DB, HUB_DB_COMMITTED, A, B, in_business_a
from apps.invoice.tests.conftest import at, issuer
from base.tenancy.tests.concurrency import plan_with_room
from base.tests.fake_gateway import gateway
from base.tests.relay_pass import no_pauses, worker

#: The marks, scopes and fixtures of the businesses' own databases, the fake gateway of erplora.com and what Invoicing's
#: tests make (its issuer, its clock, its emails kept in), that these tests take from here.
__all__ = [
    "B", "HOST", "HUB_DB", "HUB_DB_COMMITTED", "at", "gateway", "in_business_a", "issuer", "no_pauses", "worker",
    "plan_with_room",
]

#: The assistant's door at erplora.com, and the quota it answers with.
CHAT = "/internal/assistant/chat"
QUOTA = {"used": 1, "limit": 30, "resets_at": "2027-01-01T00:00:00Z", "demo": False}
def _blank_pdf() -> bytes:
    document = pdfium.PdfDocument.new()
    document.new_page(595, 842)
    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()


#: A PDF of one blank page, and a PNG of one pixel.
PDF = _blank_pdf()
PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
)


def ctx_for(role: str = "hub_admin", scope: Scope = A, actor: object = "tester", language: str = "en") -> OperationContext:
    """The context a caller with ``role`` on ``scope`` gets, as ``base.permissions`` computes it."""
    return OperationContext(scope=scope, actor=actor, permissions=permissions_of_role(role), language=language)


def as_system(scope: Scope = A) -> OperationContext:
    """The worker's context: the system, holding every permission."""
    return system_context(scope)


def run(name: str, data=None, ctx: OperationContext | None = None):
    """Runs the operation ``name`` with ``data`` (a dict or its input schema) as ``ctx`` (an admin by default)."""
    op = get(name)
    payload = data if isinstance(data, op.input) else op.input.model_validate(data or {})
    return op(ctx or ctx_for(), payload)


def upload(content: bytes = PDF, name: str = "invoice.pdf", ctx: OperationContext | None = None):
    """Uploads ``content`` as ``name`` through ``expense.expense.upload``."""
    return run("expense.expense.upload", {"name": name, "content_base64": base64.b64encode(content).decode()}, ctx)


def keep_file(key: str, content: bytes = PDF) -> None:
    """``content`` kept in business A's file store at ``key`` (``expense/…``), as an upload leaves it."""
    from django.core.files.base import ContentFile

    from base.operations import hub_id
    from base.storage import hub_prefix

    storages["hub_files"].save(f"{hub_prefix(hub_id(A))}/{key}", ContentFile(content))


def make_expense(**fields):
    """An expense straight in the database, «To review» unless said otherwise, with its tax ``lines`` if given."""
    from apps.expense.models import Expense, ExpenseTaxLine

    lines = fields.pop("lines", [])
    values = {
        "status": Expense.Status.TO_REVIEW,
        "kind": Expense.Kind.INVOICE,
        "file_key": "expense/x.pdf",
        "file_name": "x.pdf",
        "file_type": "application/pdf",
        "file_size": 10,
        "file_sha256": fields.pop("sha", None) or f"{Expense.objects.count():064x}",
        **fields,
    }
    expense = Expense.objects.create(**values)
    for position, (base, rate, tax) in enumerate(lines):
        ExpenseTaxLine.objects.create(expense=expense, base=base, rate=rate, tax=tax, position=position)
    return expense


def ready_to_confirm(**fields):
    """An invoice «To review» with every datum confirming asks for."""
    values = {
        "supplier_name": "Iberdrola",
        "supplier_tax_id": "A95758389",
        "number": "F-2026-12",
        "issue_date": dt.date(2026, 3, 14),
        "total": 12100,
        "category": "supplies",
        "lines": [(10000, "21.00", 2100)],
        **fields,
    }
    return make_expense(**values)


def make_statement(**fields):
    """A bank statement straight in the database, of October 2026 unless said otherwise."""
    from apps.expense.models import BankStatement

    values = {
        "file_name": "october.csv",
        "charges_read": 1,
        "period_from": dt.date(2026, 10, 1),
        "period_to": dt.date(2026, 10, 31),
        **fields,
    }
    return BankStatement.objects.create(**values)


def make_charge(**fields):
    """A charge of a bank statement straight in the database (its own statement unless one is given)."""
    from apps.expense.models import BankCharge

    values = {"date": dt.date(2026, 10, 15), "description": "RECIBO IBERDROLA CLIENTES", "amount": 12100, **fields}
    if "statement" not in values:
        values["statement"] = make_statement()
    return BankCharge.objects.create(**values)


@pytest.fixture(autouse=True)
def english():
    """Every test starts in English: a request in Spanish leaves its language active on the thread."""
    with translation.override("en"):
        yield


@pytest.fixture
def hub_files(settings):
    """The hub file store, in memory: what a test keeps there is gone with it."""
    settings.STORAGES = {**settings.STORAGES, "hub_files": {"BACKEND": "django.core.files.storage.InMemoryStorage"}}
    storages._storages.pop("hub_files", None)
    yield storages["hub_files"]
    storages._storages.pop("hub_files", None)


@pytest.fixture
def clock(monkeypatch):
    """``clock(instant)`` freezes ``timezone.now`` at ``instant``."""

    def freeze(instant: dt.datetime) -> dt.datetime:
        monkeypatch.setattr(timezone, "now", lambda: instant)
        return instant

    return freeze
