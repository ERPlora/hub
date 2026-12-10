"""A pass of an open ``/api/live`` stream over many queries reads the session, the business and the permissions once,
and runs them all on one connection to the business's database, closed when the pass ends.

Driven with the process's executor, the Hub's context builder and the real demo operation, counting the checks and
the connections Django opens (never the time it takes)."""

import json

import pytest
from asgiref.sync import sync_to_async
from django.contrib.sessions.backends.db import SessionStore
from django.db import close_old_connections
from django.db.backends.signals import connection_created
from django.test import RequestFactory
from live.executor import Stream, Subscription, executor
from live.operations import get

from base import operations, registry
from base.models import Membership
from base.operations import HubContextBuilder
from base.tenancy.connections import hub_alias
from base.tenancy.tests.business import HOST, HUB_DB_COMMITTED, A

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("hub_a")]

#: How many queries the screen keeps open.
QUERIES = 5


async def db(fn, *args, **kwargs):
    def call():
        try:
            return fn(*args, **kwargs)
        finally:
            close_old_connections()

    return await sync_to_async(call)()


def open_stream(django_user_model) -> Stream:
    """The stream a member of business A opens with ``QUERIES`` lists of demo items, each of another length."""
    user = django_user_model.objects.create_user(username="ana", password="pw")
    Membership.objects.create(user=user, host=A.key, role=Membership.Role.OWNER)
    session = SessionStore()
    session.create()
    request = RequestFactory().get("/api/live", HTTP_HOST=HOST)
    request.user, request.session, request.LANGUAGE_CODE = user, session, "en"
    stream = Stream(HubContextBuilder().from_request(request))
    op = get("demo.item.list")
    for limit in range(1, QUERIES + 1):
        sub = Subscription(id=f"items-{limit}", op=op, params=op.input.model_validate({"limit": limit}))
        stream.subs[sub.id] = sub
    return stream


def counting(monkeypatch, owner, name: str) -> list:
    calls = []
    real = getattr(owner, name)

    def counted(*args, **kwargs):
        calls.append(args)
        return real(*args, **kwargs)

    monkeypatch.setattr(owner, name, counted)
    return calls


@pytest.fixture(autouse=True)
def fresh_executor():
    executor.reset()
    yield
    executor.reset()


@pytest.fixture
def opened():
    """The alias of every database connection Django opens, in any thread."""
    aliases = []

    def note(sender, connection, **kwargs):
        aliases.append(connection.alias)

    connection_created.connect(note)
    yield aliases
    connection_created.disconnect(note)


async def test_a_pass_over_every_query_checks_access_once_and_opens_one_connection_to_the_business(
    django_user_model, hub_a, monkeypatch, opened
):
    stream = await db(open_stream, django_user_model)
    sessions = counting(monkeypatch, operations, "_session_ended")
    businesses = counting(monkeypatch, registry, "hub_by_slug")
    permissions = counting(monkeypatch, operations, "access_for")
    opened.clear()

    await executor.run_all(stream)

    frames = [stream.queue.get_nowait().decode() for _ in range(QUERIES)]
    assert [json.loads(frame.split("data: ", 1)[1])["id"] for frame in frames] == list(stream.subs)
    assert (len(sessions), len(businesses), len(permissions)) == (1, 1, 1)
    assert opened.count(hub_alias(hub_a)) == 1
    assert opened.count("default") == 1
