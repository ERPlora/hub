"""Fixtures of the printing tests: contexts per role and scope, users with a role on a host, and the
helpers that run printing's operations by name, the way the other apps and the routes call them.

Every test with the database runs as production does: inside business A's own database (``hub_a``, entered by
``in_business_a``). Business B (``hub_b``) has its own database beside it; a test of B asks for ``hub_b`` and enters it.
"""

import dataclasses
import datetime as dt

import pytest
from django.contrib.auth import get_user_model
from django.db import connections
from django.test import RequestFactory
from django.utils import timezone, translation
from live.context import OperationContext, Scope
from live.meta import all_live_app_configs, permissions_for_role
from live.operations import get

from psycopg.conninfo import make_conninfo

from apps.invoice.tests.conftest import catalog_of
from apps.printing.models import PrintJob
from base.models import Membership
from base.tenancy.tests.business import HOST, HUB_DB, HUB_DB_COMMITTED, A, B, in_business_a
from base.tenancy.tests.concurrency import hub_staff, plan_with_room
from base.tests.fake_gateway import gateway
from base.tests.live_runs import live_runs_ended
from base.tests.relay_pass import no_pauses

#: The marks, scopes and fixtures of the businesses' own databases, the assistant's catalogue of a person of business
#: A, the end of the live runs that base's print socket (``sockets``) waits for, and the fake erplora.com that answers
#: the reading of a printer's sheet, retrying at once, that these tests take from here.
__all__ = [
    "B",
    "HOST",
    "HUB_DB",
    "HUB_DB_COMMITTED",
    "catalog_of",
    "gateway",
    "hub_staff",
    "in_business_a",
    "live_runs_ended",
    "no_pauses",
    "plan_with_room",
]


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
    return OperationContext(scope=scope, actor=actor, permissions=permissions, language=language)


def run(name: str, data: dict | None = None, ctx: OperationContext | None = None):
    """Runs the operation ``name`` with ``data`` as its input (validated as a route would)."""
    op = get(name)
    return op(ctx or ctx_for(), op.input.model_validate(data or {}))


def printer(name: str = "Till", **more):
    """Adds a printer through ``printing.printer.create`` (a network one at 192.168.1.50 by default)."""
    data = {"name": name, "kind": "network", "address": "192.168.1.50", "usage": "receipt", **more}
    return run("printing.printer.create", data)


RECEIPT = {
    "business_name": "Salón Ana",
    "receipt_id": "T-000123",
    "items": [{"name": "Haircut", "quantity": 1, "total": 18.0}],
    "subtotal": 14.88,
    "tax_amount": 3.12,
    "total": 18.0,
    "payment_method": "Cash",
}


def enqueue(document_type: str = "receipt", document: dict | None = None, **more):
    """Queues a document through ``printing.job.create`` (a receipt by default)."""
    data = {"document_type": document_type, "document": document if document is not None else RECEIPT, **more}
    return run("printing.job.create", data)


def age(job_id, minutes: int) -> None:
    PrintJob.objects.filter(pk=job_id).update(created_at=timezone.now() - dt.timedelta(minutes=minutes))


def queued_ago(seconds: int, **more):
    """A receipt queued ``seconds`` ago."""
    job = enqueue(**more).job
    PrintJob.objects.filter(pk=job.id).update(created_at=timezone.now() - dt.timedelta(seconds=seconds))
    return job


def reaches(*printers, name: str = "Counter", retired: bool = False, seen: dt.timedelta | None = dt.timedelta(0)):
    """A device set up with ``printers``; ``seen``: how long ago it last gave news (``None``: never)."""
    from apps.printing.models import PrintDevice

    now = timezone.now()
    device = PrintDevice.objects.create(
        name=name,
        key=PrintDevice.key_of(name),
        retired_at=now if retired else None,
        last_seen_at=None if seen is None else now - seen,
    )
    device.printers.add(*(p.id for p in printers))
    return device


def from_the_app(ctx: OperationContext, device_id: str) -> OperationContext:
    """``ctx`` asking from inside the ERPlora app on ``device_id``: the SPA names its device and says it is the app."""
    request = RequestFactory().post("/api/printing/jobs", HTTP_X_DEVICE_ID=device_id, HTTP_X_NATIVE_APP="1")
    return dataclasses.replace(ctx, request=request)


@pytest.fixture(autouse=True)
def english():
    """Each test starts in English: a request of an earlier test may have left another language."""
    with translation.override("en"):
        yield


@pytest.fixture
def make_user(db):
    def make(username: str = "ana", *, host: str | None = A.key, role: str = Membership.Role.ADMIN):
        user = get_user_model().objects.create_user(username=username, password="pw")
        if host is not None:
            Membership.objects.create(user=user, host=host, role=role)
        return user

    return make


@pytest.fixture
def db_dsn(django_db_setup):
    """DSN of the test database, for raw psycopg sessions (LISTEN, or reading only what is committed)."""
    params = connections["default"].settings_dict
    return make_conninfo(
        dbname=params["NAME"],
        user=params["USER"],
        password=params["PASSWORD"],
        host=params["HOST"],
        port=params["PORT"],
    )


@pytest.fixture
def listen(db_dsn):
    """Opens a session that LISTENs on the channel of a scope: what wakes that hub's screens after the COMMIT."""
    import psycopg
    from live.outbox import channel_for

    sessions = []

    def open_session(scope: Scope):
        session = psycopg.connect(db_dsn, autocommit=True)
        sessions.append(session)
        session.execute(f"LISTEN {channel_for(scope)}")
        return session

    yield open_session
    for session in sessions:
        session.close()


def received(session, timeout: float = 1.0, stop_after: int | None = None) -> list[tuple[str, dict]]:
    """The notifications a ``listen`` session got: (channel, payload) pairs."""
    import json

    return [(note.channel, json.loads(note.payload)) for note in session.notifies(timeout=timeout, stop_after=stop_after)]
