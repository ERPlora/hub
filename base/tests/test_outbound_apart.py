"""Reading the database apart (``base.outbound.apart``): an operation that touches no database (``database=False``,
it waits on the network) reads the rows it needs in a thread of its own, in its own database context and language, on
another connection that is given back before the wait; what the read returns, or raises, comes back to the caller.

Real threads on the real database: the session's hub ``hub_a``, committed (another thread never sees a test's
transaction).
"""

import threading

import pytest
from django.db import connections
from django.utils import translation
from django.utils.translation import gettext
from live.context import OperationContext
from live.models import OutboxEvent
from live.operations import Operation
from ninja import Schema

from base import outbound
from base.tenancy import context
from base.tenancy.tests.business import A, HUB_DB_COMMITTED

pytestmark = HUB_DB_COMMITTED


class Counted(Schema):
    count: int = 0


def an_event() -> None:
    OutboxEvent.objects.create(scope_kind="host", scope_key=A.key, name="demo.item.created", payload={})


def test_it_reads_in_a_thread_of_its_own_in_the_callers_database_and_gives_back_what_it_read(hub_a):
    with context.use_hub(hub_a) as active:
        an_event()
        caller = threading.get_ident()

        def read():
            return threading.get_ident(), context.current_alias(), OutboxEvent.objects.count()

        thread, alias, count = outbound.apart(read)

    assert thread != caller
    assert (alias, count) == (active.alias, 1)


def test_what_the_read_raises_reaches_the_caller(hub_a):
    def fails():
        raise LookupError("no such row")

    with context.use_hub(hub_a), pytest.raises(LookupError, match="no such row"):
        outbound.apart(fails)


def test_it_reads_in_the_callers_language(hub_a):
    with context.use_hub(hub_a), translation.override("es"):
        assert outbound.apart(lambda: gettext("Yes")) == "Sí"


def test_the_connection_it_read_on_is_given_back(hub_a):
    used = []

    def read():
        wrapper = connections[context.current_alias()]
        OutboxEvent.objects.exists()
        used.append(wrapper)

    with context.use_hub(hub_a):
        outbound.apart(read)

    assert used and used[0].connection is None


def test_an_operation_that_touches_no_database_reads_apart_and_holds_no_transaction_while_it_waits(hub_a):
    seen: dict = {}

    def read() -> int:
        seen["read_on"] = connections[context.current_alias()]
        return OutboxEvent.objects.count()

    def body(ctx, data) -> dict:
        count = outbound.apart(read)
        # Where it would wait on the network: no connection of the read open, no transaction of its own.
        seen["read_left_open"] = seen["read_on"].connection
        seen["own_transaction"] = connections[context.current_alias()].in_atomic_block
        return {"count": count}

    waits = Operation(
        name="base.probe.wait", kind="query", permission=None, input=Schema, output=Counted, expose_api=False,
        ai=None, fn=body, database=False,
    )
    with context.use_hub(hub_a):
        an_event()
        answered = waits(OperationContext(scope=A, actor="system", permissions=frozenset()), Schema())

    assert answered.count == 1
    assert seen["read_left_open"] is None
    assert seen["own_transaction"] is False
