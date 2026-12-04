"""A calculation waits up to a minute on AWS, and a business on the Free plan has one transaction at once: one held
open during that minute would answer 503 ``base.hub_busy`` to everybody else of the business. So the sources are read
apart (``base.outbound.apart``, its connection given back) and the calculation runs from an operation with no
transaction of its own (``database=False``); inside an operation holding one it is refused before any session opens.

Real threads on the real database (``hub_a``, committed: another thread never sees a test's transaction), with no plan
in its photo: Free, one transaction at once in this process.
"""

import threading
from pathlib import Path

import pytest
from django.db import connections, transaction
from live.context import OperationContext
from live.errors import LiveMisuse
from live.models import OutboxEvent
from live.operations import Operation
from ninja import Schema

from apps.reports import interpreter
from apps.reports.tests.test_interpreter import calculation
from base import outbound
from base.tenancy import context, limits
from base.tenancy.tests.business import A, HUB_DB_COMMITTED

pytestmark = HUB_DB_COMMITTED


class Counted(Schema):
    count: int = 0


@pytest.fixture(autouse=True)
def free_plan(monkeypatch):
    """A fresh limiter in the process for the business, which has no plan: Free's one transaction at once, waited for
    a short while before 503."""
    monkeypatch.setattr(limits, "_limiters", {})
    monkeypatch.setattr(limits, "SLOT_WAIT_SECONDS", 0.3)


def another_transaction(hub) -> str:
    """What another request of the business gets now, in a thread of its own: in, or 503."""
    seen: list[str] = []

    def write() -> None:
        try:
            with context.use_hub(hub):
                alias = context.current_alias()
                with transaction.atomic(using=alias), connections[alias].cursor() as cursor:
                    cursor.execute("SELECT 1")
            seen.append("in")
        except limits.HubBusy as busy:
            seen.append(busy.code)
        finally:
            connections.close_all()

    thread = threading.Thread(target=write)
    thread.start()
    thread.join()
    return seen[0]


def operation(body, *, database: bool) -> Operation:
    return Operation(
        name="reports.probe.calculate", kind="query", permission=None, input=Schema, output=Counted,
        expose_api=False, ai=None, fn=body, database=database,
    )  # fmt: skip


def as_system() -> OperationContext:
    return OperationContext(scope=A, actor="system", permissions=frozenset())


def test_the_probe_sees_a_transaction_held_open_take_the_one_place(hub_a):
    with context.use_hub(hub_a):
        alias = context.current_alias()
        with transaction.atomic(using=alias), connections[alias].cursor() as cursor:
            cursor.execute("SELECT 1")
            assert another_transaction(hub_a) == "base.hub_busy"
    assert another_transaction(hub_a) == "in"


def test_while_it_calculates_the_business_has_its_one_place_free_and_the_read_connection_back(hub_a, agentcore):
    """The operation's own thread holds no transaction while it waits (it may keep the idle connection of the check that
    the app is on: in production that idle client holds no server connection of PgBouncer, which pools by transaction,
    and no place of the plan, which counts transactions); the read's own connection is closed."""
    seen: dict = {}

    def read() -> int:
        seen["read on"] = connections[context.current_alias()]
        return OutboxEvent.objects.count()

    def meanwhile(folder: Path) -> None:
        seen["another request"] = another_transaction(hub_a)
        seen["read left open"] = seen["read on"].connection
        seen["own transaction"] = connections[context.current_alias()].in_atomic_block

    def body(ctx, data) -> dict:
        count = outbound.apart(read)
        outcome = interpreter.run(calculation(f"report.number('Events', {count})\n", {"events": []}))
        return {"count": outcome.pieces[0].value}

    agentcore.during["executeCode"] = meanwhile
    with context.use_hub(hub_a):
        OutboxEvent.objects.create(scope_kind="host", scope_key=A.key, name="demo.item.created", payload={})
        answered = operation(body, database=False)(as_system(), Schema())

    assert answered.count == 1
    assert {key: seen[key] for key in ("another request", "read left open", "own transaction")} == {
        "another request": "in", "read left open": None, "own transaction": False,
    }  # fmt: skip


def test_inside_an_operation_that_holds_a_transaction_it_is_refused_before_any_session(hub_a, agentcore):
    def body(ctx, data) -> dict:
        interpreter.run(calculation())
        return {}

    with context.use_hub(hub_a), pytest.raises(LiveMisuse, match="database=False"):
        operation(body, database=True)(as_system(), Schema())

    assert agentcore.calls == []
