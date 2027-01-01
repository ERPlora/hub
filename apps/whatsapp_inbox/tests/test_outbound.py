"""What the inbox hands to erplora.com after a COMMIT never holds the worker.

One worker relays the outbox of every hub and runs the scheduled tasks in one loop, and Django runs what a transaction
leaves for after its COMMIT right there: the message an automation of hub A sends (door 5), the number an erased card
asks erplora.com to forget (door 6), and what the tick hands over again (messages, erasures, templates and their
deletions, doors 5, 6, 8 and 9) would hold every other delivery, of every hub, and the scheduled tasks while erplora.com
does not answer (up to 20 s a call). So they go through ``base.outbound``: a thread of the worker's own makes the call,
with no database connection held while it waits, and each still goes out once, with its own key.

erplora.com answers here only once the test lets it (5 s at most: a worker that waits for it fails the test instead of
hanging), and every delivery of hub B lets it, so the order says who waited for whom. Each hub is in its own database
and the worker's real pass serves A before B. The real pool runs the calls (``outbound_threads``), on committed data.
"""

import datetime as dt
import threading
import time
import uuid
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from types import SimpleNamespace

import httpx
import pytest
import respx
from django.db import connections
from django.utils import timezone

from apps.flow.tests.test_relay import heard_by_hub_b
from apps.inventory.models import Category, Product, ProductCategory
from apps.whatsapp_inbox import clock, gateway
from apps.whatsapp_inbox.models.conversations import Conversation, Message
from apps.whatsapp_inbox.models.templates import Template
from apps.whatsapp_inbox.queries.scheduled_pending import STUCK_AFTER
from apps.whatsapp_inbox.tests.conftest import HUB_DB_COMMITTED, NOW, B, answers_by_hand, card, connect, ctx_for, receive, run, system, template
from apps.whatsapp_inbox.tests.test_relay_notify import confirm, salon
from base import outbound, relay, scheduler
from base.tenancy.context import use_hub

SAAS = "http://saas.test"
SEND = f"{SAAS}/internal/whatsapp/send"
ERASE = f"{SAAS}/internal/whatsapp/erase"
REGISTER = f"{SAAS}/internal/whatsapp/templates"
DELETE = f"{SAAS}/internal/whatsapp/templates/delete"
#: The most a test waits for what the worker's thread hands over.
WAIT_SECONDS = 10
#: erplora.com did not answer: what was on its way stays so, for the tick to hand over again.
UNANSWERED = httpx.Response(503, json={})


def answering_late(monkeypatch, name: str) -> SimpleNamespace:
    """erplora.com's door ``gateway.<name>`` answers once ``.answer`` is set (5 s at most) when ``.armed``;
    ``.timeline`` says, in order, what happened meanwhile and when it came back (``"answered"``), and ``.held``
    whether the thread that waited for it held a database connection meanwhile."""
    timeline: list[str] = []
    held: list[bool] = []
    answer, armed = threading.Event(), threading.Event()
    real = getattr(gateway, name)

    def late(*args, **kwargs):
        if not armed.is_set():
            return real(*args, **kwargs)
        held.append(any(database.connection is not None for database in connections.all(initialized_only=True)))
        answer.wait(timeout=5)
        reply = real(*args, **kwargs)
        timeline.append("answered")
        return reply

    monkeypatch.setattr(gateway, name, late)
    return SimpleNamespace(timeline=timeline, held=held, answer=answer, armed=armed)


def hub_b_writes(hub_b) -> None:
    """Hub B makes a card meanwhile: its event waits in its outbox, for the same pass of the worker."""
    with use_hub(hub_b):
        system("customer.customer.create", {"name": "Bea Ruiz"}, B)


def settled(done: Callable[[], bool]) -> None:
    """What the worker's thread handed over came back and was recorded."""
    deadline = time.monotonic() + WAIT_SECONDS
    while not done() and time.monotonic() < deadline:
        time.sleep(0.05)
    assert done()


def waited_for_nobody(late: SimpleNamespace) -> None:
    assert late.timeline, "erplora.com was never called"
    assert late.timeline[0].endswith("customer.customer.created in b"), late.timeline
    assert late.timeline.count("answered") == 1
    assert late.held == [False]  # it waited on erplora.com with no connection held


# ── The relay: a reaction of hub A that hands something to erplora.com ───────────────────────────────────────────────


@pytest.mark.outbound_threads
@HUB_DB_COMMITTED
def test_a_late_send_of_hub_a_never_holds_the_deliveries_of_hub_b(monkeypatch, tick, hub_b):
    """WHATSAPP_INBOX-F37: confirming an appointment tells the customer through erplora.com; the relay goes on."""
    with respx.mock(assert_all_called=False) as saas:
        door = saas.post(SEND).mock(return_value=httpx.Response(200, json={"wa_message_id": "wamid.OUT"}))
        appointment = salon()
        relay.run(timezone.now())  # the salon's own events: nothing is sent
        late = answering_late(monkeypatch, "send")
        late.armed.set()
        confirm(appointment)  # hub A is served first: its relay hands it over before hub B's
        hub_b_writes(hub_b)
        heard_by_hub_b(monkeypatch, late)

        tick()

        settled(lambda: Message.objects.filter(direction="outbound", status=Message.Status.SENT).exists())
    waited_for_nobody(late)
    assert door.call_count == 1
    assert Message.objects.filter(direction="outbound").count() == 1


@pytest.mark.outbound_threads
@HUB_DB_COMMITTED
def test_a_late_erasure_of_hub_a_never_holds_the_deliveries_of_hub_b(monkeypatch, tick, hub_b):
    """WHATSAPP_INBOX-F11: erasing a card asks erplora.com to forget her number; the relay goes on."""
    with respx.mock(assert_all_called=False) as saas:
        door = saas.post(ERASE).mock(return_value=httpx.Response(200, json={"erased": True}))
        receive("wamid.1")
        ana = card()
        relay.run(timezone.now())  # her card claims her conversation
        late = answering_late(monkeypatch, "erase")
        late.armed.set()
        run("customer.customer.erase", {"id": str(ana.id), "reason": "Lo pidió por WhatsApp"}, ctx_for("hub_owner"))
        hub_b_writes(hub_b)
        heard_by_hub_b(monkeypatch, late)

        tick()

        settled(lambda: Conversation.objects.get().erase_status == Conversation.EraseStatus.DONE)
    waited_for_nobody(late)
    assert door.call_count == 1


@pytest.mark.outbound_threads
@HUB_DB_COMMITTED
def test_the_messages_of_one_answer_reach_her_in_order_however_long_each_takes(monkeypatch):
    """WHATSAPP_INBOX-F44: the pool runs several jobs at once, and the first message is the slowest."""
    connect()
    receive("wamid.1", sent_at=timezone.now().isoformat())
    arrived: list[str] = []

    def slower_first(*, text, **_kwargs):
        time.sleep(0.1 * (4 - len(arrived)))
        arrived.append(text)
        return gateway.Reply(kind=gateway.SENT, wa_message_id=f"wamid.{text}")

    monkeypatch.setattr(gateway, "send", slower_first)
    texts = the_menu_asked_for()

    settled(lambda: Message.objects.filter(direction="outbound", status=Message.Status.SENT).count() == 4)
    assert arrived == texts


def the_menu_asked_for() -> list[str]:
    """Four messages of one answer on their way to erplora.com, in their order."""
    for number in range(3):
        category = Category.objects.create(name=f"Parte {number}", slug=f"parte-{number}", order=number)
        dish = Product.objects.create(name=f"Plato {number}", sku=f"P{number}", price=100)
        ProductCategory.objects.create(product=dish, category=category)
    run("whatsapp_inbox.message.auto_reply", {"phone": "+34600111222", "text": "Aquí tienes", "catalog": "all"})
    return list(Message.objects.filter(direction="outbound").order_by("id").values_list("body", flat=True))


@pytest.mark.parametrize("silence", [gateway.UNREACHABLE, gateway.UNKNOWN])
@HUB_DB_COMMITTED
def test_a_message_without_an_answer_holds_the_ones_after_it_until_it_goes(monkeypatch, silence):
    """WHATSAPP_INBOX-F44: they go out later, in their order; never the rest first and that one minutes afterwards."""
    connect()
    receive("wamid.1", sent_at=timezone.now().isoformat())
    asked: list[str] = []
    silent = {2}  # the second call gets no answer

    def send(*, text, **_kwargs):
        asked.append(text)
        kind = silence if len(asked) in silent else gateway.SENT
        return gateway.Reply(kind=kind, wa_message_id=f"wamid.OUT{len(asked)}" if kind == gateway.SENT else "")

    monkeypatch.setattr(gateway, "send", send)
    texts = the_menu_asked_for()
    assert asked == texts[:2]

    # The rest waits since before the one without an answer was tried: alone, it would go first.
    Message.objects.filter(status="queued").update(status_at=clock.now() - STUCK_AFTER * 2)
    system("whatsapp_inbox.delivery.resume")
    assert asked == texts[:2]

    Message.objects.filter(status="sending").update(status_at=clock.now() - STUCK_AFTER * 2)
    system("whatsapp_inbox.delivery.resume")
    assert asked[2:] == texts[1:]
    assert not Message.objects.filter(direction="outbound").exclude(status=Message.Status.SENT).exists()


@HUB_DB_COMMITTED
def test_a_refused_message_or_one_already_sent_never_holds_the_ones_after_it(monkeypatch):
    connect()
    receive("wamid.1", sent_at=timezone.now().isoformat())
    asked: list[str] = []

    def send(*, text, **_kwargs):
        asked.append(text)
        if len(asked) == 1:  # somebody retried the next one by hand meanwhile
            Message.objects.filter(body__startswith="*Parte 0*").update(status="sent", wa_message_id="wamid.hand")
        if len(asked) == 2:
            return gateway.Reply(kind=gateway.REFUSED, code="whatsapp.rejected", message="No")
        return gateway.Reply(kind=gateway.SENT, wa_message_id=f"wamid.OUT{len(asked)}")

    monkeypatch.setattr(gateway, "send", send)
    texts = the_menu_asked_for()
    assert asked == [texts[0], *texts[2:]]


# ── The tick: what was left on its way, handed over again ────────────────────────────────────────────────────────────


@contextmanager
def the_worker_stopping() -> Iterator[None]:
    """What commits meanwhile is never handed over by the worker that took it: it was on its way out (a deploy)."""
    running = outbound._pool
    stopped = outbound.Pool()
    stopped.stop(grace=0)
    outbound._pool = stopped
    try:
        yield
    finally:
        outbound._pool = running


@dataclass(frozen=True)
class Stuck:
    """Something the inbox left on its way to erplora.com: its door, what erplora.com answers at last, how it is
    made (a real operation) and how it reads once recorded, and the key every attempt goes with (doors 5 and 8)."""

    door: str
    url: str
    answer: dict
    make: Callable[[], Callable[[], bool]]
    key: Callable[[], str] | None = None


def a_reply() -> Callable[[], bool]:
    connect()
    receive("wamid.1", sent_at=(NOW - dt.timedelta(minutes=10)).isoformat())
    sent = run(
        "whatsapp_inbox.message.send",
        {"id": str(Conversation.objects.get().id), "text": "Sí, a las 10", "client_message_id": str(uuid.uuid7())},
    )
    return lambda: Message.objects.get(pk=sent.id).status == Message.Status.SENT


def a_reply_key() -> str:
    return str(Message.objects.get(origin=Message.Origin.HUB).client_message_id)


def an_erased_number() -> Callable[[], bool]:
    receive("wamid.1")
    run("whatsapp_inbox.conversation.erase", {"id": str(Conversation.objects.get().id)})
    return lambda: Conversation.objects.get().erase_status == Conversation.EraseStatus.DONE


def a_new_template() -> Callable[[], bool]:
    connect()
    made = run(
        "whatsapp_inbox.template.create",
        {
            "name": "recordatorio_cita",
            "language": "es",
            "category": "UTILITY",
            "body": "Hola {{1}}, te esperamos el {{2}}.",
            "body_examples": ["Ana", "viernes"],
            "submit_key": str(uuid.uuid7()),
        },
    )
    return lambda: Template.objects.get(pk=made.id).submit_state == Template.SubmitState.NONE


def a_deleted_template() -> Callable[[], bool]:
    connect(templates=[template()])
    approved = Template.objects.get(name="recordatorio")
    run("whatsapp_inbox.template.delete", {"id": str(approved.id)})
    return lambda: Template.objects.get(pk=approved.id).delete_state == Template.DeleteState.DONE


STUCK = [
    pytest.param(Stuck("send", SEND, {"wa_message_id": "wamid.OUT"}, a_reply, a_reply_key), id="message"),
    pytest.param(Stuck("erase", ERASE, {"erased": True}, an_erased_number), id="erasure"),
    pytest.param(
        Stuck(
            "submit_template",
            REGISTER,
            {"meta_id": "meta-1", "status": "PENDING"},
            a_new_template,
            lambda: str(Template.objects.get().submit_key),
        ),
        id="template",
    ),
    pytest.param(Stuck("delete_template", DELETE, {"deleted": True}, a_deleted_template), id="template-deletion"),
]


@pytest.mark.outbound_threads
@HUB_DB_COMMITTED
@pytest.mark.parametrize("stuck", STUCK)
def test_what_the_tick_hands_over_again_never_holds_the_relay(stuck, fixed_clock, monkeypatch, tick, hub_b):
    answers_by_hand()
    late = answering_late(monkeypatch, stuck.door)
    with respx.mock(assert_all_called=False) as saas:
        door = saas.post(stuck.url).mock(return_value=UNANSWERED)
        with the_worker_stopping():
            done = stuck.make()
        assert not done()
        door.mock(return_value=httpx.Response(200, json=stuck.answer))
        monkeypatch.setattr(fixed_clock, "now", lambda: NOW + dt.timedelta(minutes=3))  # past its 2 minutes
        hub_b_writes(hub_b)
        heard_by_hub_b(monkeypatch, late)
        late.armed.set()
        scheduler.sync(timezone.now() - dt.timedelta(minutes=6))  # whatsapp_inbox.resume_deliveries (every 5 min) is due

        # One tick of the worker's real loop: in hub A the relay, then the scheduled tasks (the inbox's hands it over
        # again); then hub B.
        tick()

        settled(done)
    waited_for_nobody(late)
    assert [call.response.status_code for call in door.calls][-1:] == [200]
    assert sum(call.response.status_code == 200 for call in door.calls) == 1
    if stuck.key is not None:  # never twice at erplora.com: every attempt with the same key
        assert {call.request.headers["Idempotency-Key"] for call in door.calls} == {stuck.key()}
