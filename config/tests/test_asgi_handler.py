"""The Hub's process keeps answering with every connection of its control pool in use by a request that waits.

Django keeps the database connections a request opened in its thread until the request ends. Two kinds of request
never gave the pooled connection to control back, and with a handful of them the whole process answered 503
«database» to every business, for as long as they lasted:

- an open ``/api/live`` stream, which lasts as long as its browser tab, held the connection the host gate opened;
- a request the server cancels while its thread is still working (Daphne does it a while after its client left)
  never gave it back at all: the pool counted it as lent for the rest of the process's life.

And a request already answered stayed alive with all it received until Python's cycle collector passed: photo uploads
one after another took the process past its memory limit.

Each test drives ``config.asgi.application`` as Daphne does, with the request in a context of its own (so its sync
parts run in a thread and with connections of their own), and reads what the process still holds after it: the control
pool's own count of connections lent, or the requests alive.
"""

import asyncio
import base64
import contextlib
import contextvars
import gc
import io
import json
import os
import threading
import time

import pytest
from asgiref.sync import sync_to_async
from django.db import DEFAULT_DB_ALIAS, close_old_connections, connections
from django.http import HttpRequest
from django.middleware.csrf import _get_new_csrf_string
from live.executor import executor
from PIL import Image as PILImage

from base import registry
from base.health import forget_readiness
from base.operations import HubContextBuilder
from base.tenancy.tests import hubs
from base.tests.test_session_revoke import ANA, login
from config.asgi import application

pytestmark = pytest.mark.django_db(databases=hubs.HUB_DATABASES, transaction=True)

#: A stream of the shell, as the SPA opens one per tab.
SUBSCRIPTIONS = base64.urlsafe_b64encode(
    json.dumps([{"id": "items", "op": "demo.item.list", "params": {}}]).encode()
).decode().rstrip("=")


@pytest.fixture(autouse=True)
def fresh_executor():
    executor.reset()
    yield
    executor.reset()


def lent() -> int:
    """How many connections the control pool has handed out and not got back."""
    stats = connections[DEFAULT_DB_ALIAS].pool.get_stats()
    return stats["pool_size"] - stats["pool_available"]


async def signed_in(hub) -> str:
    """The session key of an owner of ``hub``, opened as its login does."""

    def call():
        try:
            return login(ANA, hub, role="hub_owner")
        finally:
            close_old_connections()

    return await sync_to_async(call)()


class Request:
    """One request served by ``application`` as Daphne serves it: its own context, a client that may leave."""

    def __init__(
        self, hub, path: str, query: bytes = b"", session: str = "", method: str = "GET", body: bytes = b"", headers=()
    ) -> None:
        self.scope = {
            "type": "http",
            "asgi": {"version": "3.0", "spec_version": "2.3"},
            "http_version": "1.1",
            "method": method,
            "scheme": "http",
            "path": path,
            "raw_path": path.encode(),
            "query_string": query,
            "root_path": "",
            "headers": [
                (b"host", f"{hub.slug}.localhost:8000".encode()),
                (b"cookie", f"sessionid={session}".encode()),
                *headers,
            ],
            "client": ("127.0.0.1", 50000),
            "server": ("127.0.0.1", 8000),
        }
        self.inbox: asyncio.Queue = asyncio.Queue()
        self.inbox.put_nowait({"type": "http.request", "body": body, "more_body": False})
        self.sent: list[dict] = []
        self.task: asyncio.Task | None = None

    def start(self) -> "Request":
        self.task = asyncio.get_running_loop().create_task(
            application(self.scope, self.inbox.get, self._send), context=contextvars.Context()
        )
        return self

    async def _send(self, message: dict) -> None:
        self.sent.append(message)

    @property
    def status(self) -> int | None:
        return self.sent[0]["status"] if self.sent else None

    def body(self) -> bytes:
        return b"".join(message.get("body", b"") for message in self.sent[1:])

    async def until(self, condition, timeout: float = 15) -> None:
        deadline = time.monotonic() + timeout
        while not condition():
            assert time.monotonic() < deadline, f"Still waiting; sent so far: {self.sent!r}"
            await asyncio.sleep(0.02)

    async def leave(self) -> None:
        """The client goes away and the request ends."""
        self.inbox.put_nowait({"type": "http.disconnect"})
        with contextlib.suppress(asyncio.CancelledError):
            await asyncio.wait_for(self.task, 15)


def live_stream(hub, session: str) -> Request:
    return Request(hub, "/api/live", query=f"s={SUBSCRIPTIONS}".encode(), session=session)


async def test_an_open_live_stream_holds_no_connection_to_control(hub_a):
    session = await signed_in(hub_a)
    before = lent()

    stream = live_stream(hub_a, session).start()
    await stream.until(lambda: b"event: result" in stream.body())
    during = lent()
    await stream.leave()

    assert (stream.status, during) == (200, before)


async def test_as_many_open_live_streams_as_the_pool_holds_leave_both_businesses_served(hub_a, hub_b):
    sessions = {hub_a: await signed_in(hub_a), hub_b: await signed_in(hub_b)}
    tabs = connections[DEFAULT_DB_ALIAS].pool.max_size
    streams = [live_stream(hub, sessions[hub]).start() for hub in [hub_a, hub_b] * (tabs // 2 + 1)][:tabs]
    for stream in streams:
        await stream.until(lambda stream=stream: len(stream.sent) > 1)

    # The readiness the balancer reads, and a request of each business that its host gate lets through.
    forget_readiness()
    probes = [Request(hub_a, "/readyz").start(), *(Request(hub, "/api/live").start() for hub in (hub_a, hub_b))]
    for probe in probes:
        await asyncio.wait_for(probe.task, 15)
    for stream in streams:
        await stream.leave()

    answers = [(probe.status, json.loads(probe.body())) for probe in probes]
    assert [stream.status for stream in streams] == [200] * tabs
    assert answers[0] == (200, {"status": "ok"})
    assert [(status, body["error"]["code"]) for status, body in answers[1:]] == [(401, "unauthorized")] * 2


async def test_a_request_the_server_cancels_gives_its_connection_to_control_back(hub_a, monkeypatch):
    working, done = threading.Event(), threading.Event()
    read = registry.hub_by_slug

    def slow_gate(slug):
        """The host gate's read, then a wait with the connection still held, as a slow download from storage."""
        row = read(slug)
        working.set()
        time.sleep(1)
        done.set()
        return row

    monkeypatch.setattr(registry, "hub_by_slug", slow_gate)
    before = lent()

    request = Request(hub_a, "/").start()
    await request.until(working.is_set)
    request.inbox.put_nowait({"type": "http.disconnect"})
    await asyncio.sleep(0.2)
    # Daphne cancels what is still running application_close_timeout seconds after its client left.
    request.task.cancel()
    with contextlib.suppress(asyncio.CancelledError):
        await asyncio.wait_for(request.task, 15)
    await request.until(done.is_set)
    await asyncio.sleep(0.5)
    gc.collect()

    assert lent() == before


def photo_upload(hub, session: str, csrf: str, body: bytes) -> Request:
    """``POST /api/website/images`` from the editor of ``hub``'s website, signed in."""
    headers = [
        (b"cookie", f"csrftoken={csrf}".encode()),
        (b"x-csrftoken", csrf.encode()),
        (b"content-type", b"application/json"),
        (b"content-length", str(len(body)).encode()),
    ]
    return Request(hub, "/api/website/images", session=session, method="POST", body=body, headers=headers)


def a_photo_of_4_mb() -> bytes:
    """The body of a photo upload as the editor sends it, the file in base64: over Django's own 2.5 MB ceiling."""
    buffer = io.BytesIO()
    PILImage.frombytes("RGB", (1000, 1000), os.urandom(3_000_000)).save(buffer, format="PNG")
    file = base64.b64encode(buffer.getvalue()).decode()
    return json.dumps({"filename": "noise.png", "content_type": "image/png", "data_base64": file}).encode()


def requests_alive() -> int:
    return sum(isinstance(found, HttpRequest) for found in gc.get_objects())


async def test_uploads_already_answered_do_not_stay_alive_waiting_for_the_cycle_collector(hub_a, hub_files):
    session, csrf, body = await signed_in(hub_a), _get_new_csrf_string(), a_photo_of_4_mb()
    gc.collect()
    # Python's cycle collector runs when it counts enough new objects, not bytes: off, it frees nothing behind our back.
    gc.disable()
    try:
        before = requests_alive()
        uploads = [photo_upload(hub_a, session, csrf, body).start() for _ in range(4)]
        for upload in uploads:
            await asyncio.wait_for(upload.task, 30)
        statuses = [upload.status for upload in uploads]
        left = requests_alive() - before
    finally:
        gc.enable()

    assert (statuses, left) == ([201] * 4, 0)


async def test_a_live_query_still_running_when_its_tab_closes_reads_the_request_of_its_stream(hub_a, monkeypatch):
    working, left, done = threading.Event(), threading.Event(), threading.Event()
    read: list[str] = []
    refresh = HubContextBuilder.refresh

    def slow_refresh(self, ctx):
        """What every run of a live query does first, in its own thread, and it outlasts the stream it runs for."""
        working.set()
        left.wait(15)
        try:
            read.append(ctx.request.COOKIES["sessionid"])
            return refresh(self, ctx)
        finally:
            done.set()

    monkeypatch.setattr(HubContextBuilder, "refresh", slow_refresh)
    session = await signed_in(hub_a)

    stream = live_stream(hub_a, session).start()
    await stream.until(working.is_set)
    await stream.leave()
    left.set()
    await stream.until(done.is_set)

    assert read == [session]
