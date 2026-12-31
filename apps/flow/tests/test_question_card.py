"""FLOW-F29 step 1, FLOW-F38 step 4: in the assistant's change that waits in «Waiting for your answer» each datum comes
with the question as the assistant's confirmation card in the chat says it (BASE-F97 step 2, ``base.assistant.cards.card``),
read for whoever opens the inbox: a moment in their language at the business's hour, a value of a closed list by its
label, an amount in cents marked as money, a yes or no as one, a list as a list, and a record by its name only when they
may read it — never by its id. The details keep only what the assistant said.
"""

import datetime as dt
import json
import re

import pytest
from django.contrib.auth import get_user_model
from live.operations import Operation, registry
from ninja import Field, Schema

from apps.customer.models import Customer
from apps.agent import acting, gateway as doors
from apps.flow.models import Flow, Question
from apps.flow.queries.reads import TURN
from base import routed
from base.models import Hub, Membership
from base.operations_told import Catalog
from base.schemas.assistant import names
from base.tenancy.context import use_hub
from base.tests.agent_turns import together, wants
from base.tests.fake_gateway import gateway  # noqa: F401 - the fixture

from .conftest import A, CHAT, HUB_DB, NOON, ctx_for, make_flow, run

pytestmark = HUB_DB

SERVICE = "0192f0b2-2222-7000-8000-000000000002"
MEMBER = "0192f0b2-3333-7000-8000-000000000003"

#: What a datum of the card never carries: an id…
AN_ID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", re.IGNORECASE)
#: …nor a day or a time as ISO 8601 writes them.
AN_ISO_MOMENT = re.compile(r"\d{4}-\d{2}-\d{2}|\d{2}:\d{2}:\d{2}")


class ChoreStepIn(Schema):
    title: str


class ChorePlanIn(Schema):
    """A write with one datum of each kind the card says in words. ``price`` is an amount by its schema's mark;
    ``price_cents`` is named as one but carries no mark, so it is none (hub#917: only the mark says an amount)."""

    title: str
    due_at: dt.datetime
    price: int = Field(json_schema_extra={"money": True})
    price_cents: int
    urgent: bool
    steps: list[ChoreStepIn]
    person: str = Field(json_schema_extra=names("base.person.detail", by="person"))


#: A write of an app that is on (Tasks), granted to the automation like any other.
PLAN = Operation(
    name="task.task.plan",
    kind="command",
    permission="task.add",
    input=ChorePlanIn,
    output=ChorePlanIn,
    expose_api=False,
    ai={"description": "Plans a chore for someone."},
    fn=lambda ctx, data: data,
)

CHORE = {
    "title": "Call Ana",
    "due_at": "2026-11-02T10:00:00+01:00",
    "price": 2500,
    "price_cents": 1500,
    "urgent": True,
    "steps": [{"title": "Dial"}, {"title": "Note it"}],
    "person": "saas:3",
}

#: Who runs the business (they may read a person), and someone who may answer the assistant's change (it is asked
#: of whoever manages automations) but may not read a person of the business.
OWNER = {"base.view_home", "base.administer_hub", "flow.view", "flow.answer", "flow.answer_manager", "flow.manage"}
NO_PEOPLE = {"base.view_home", "flow.view", "flow.answer", "flow.manage"}


@pytest.fixture(autouse=True)
def no_pauses(monkeypatch):
    monkeypatch.setattr(doors, "PAUSES", (0, 0))


@pytest.fixture
def plan(monkeypatch):
    """The API serves it and the catalogue tells it, as it does any other write of Tasks."""
    monkeypatch.setitem(registry, PLAN.name, PLAN)
    monkeypatch.setattr(routed, "serves", lambda name, real=routed.serves: name == PLAN.name or real(name))
    monkeypatch.setattr(acting, "serves", routed.serves)
    told = {PLAN.name: {"kind": "command", "description": "", "input": ChorePlanIn.model_json_schema()}}
    real = Catalog.contracts
    monkeypatch.setattr(Catalog, "contracts", lambda self, names: real(self, names) | {name: told[name] for name in names if name in told})
    return PLAN


@pytest.fixture
def eva():
    """Eva Gil, an employee of the business, as erplora.com names her (``saas:3``)."""
    user = get_user_model().objects.create_user(username="saas:3", password="pw", first_name="Eva", last_name="Gil")
    Membership.objects.create(user=user, host=A.key, role=Membership.Role.EMPLOYEE)
    return user


def waiting(worker, gateway, operation: str, arguments: dict, text: str = "") -> Question:
    """An automation whose assistant, asking first, wants to run ``operation`` with ``arguments``: its question."""
    step = {"id": "s1", "kind": "assistant", "prompt": "Help {{input.name}}", "tools": [operation]}
    flow = make_flow(trigger_kind=Flow.Trigger.MANUAL, steps=[step], grants=[operation])
    gateway.reply(CHAT, json=together(wants(operation, arguments), text=text))
    ran = worker.request("flow.flow.run", {"id": str(flow.id), "input": {"name": "Ana"}})
    worker()
    return Question.objects.get(run_id=ran.id)


def row_of(question: Question, permissions: set[str], language: str = "es") -> dict:
    ctx = ctx_for(permissions=permissions, language=language)
    [row] = [row for row in run("flow.question.list", {}, ctx).rows if row.id == question.id]
    return row.model_dump(mode="json")


def values(row: dict) -> dict:
    return {field["name"]: field["value"] for field in row["fields"]}


def kinds(row: dict) -> dict:
    return {field["name"]: field["kind"] for field in row["fields"]}


@pytest.mark.parametrize(
    ("language", "due", "label"),
    [("es", "2 nov 2026, 10:00", "Título"), ("en", "Nov 2, 2026, 10:00\u202fAM", "Title")],
)
def test_each_datum_of_the_change_comes_as_the_chat_card_says_it(gateway, clock, worker, plan, eva, language, due, label):
    clock(NOON)
    question = waiting(worker, gateway, PLAN.name, CHORE)
    row = row_of(question, OWNER, language)
    assert values(row) == {
        "title": "Call Ana",
        "due_at": due,
        "price": 2500,
        "price_cents": 1500,
        "urgent": True,
        "steps": [{"title": "Dial"}, {"title": "Note it"}],
        "person": "Eva Gil",
    }
    assert kinds(row) == {
        "title": "text", "due_at": "text", "price": "money", "price_cents": "text", "urgent": "bool", "steps": "list",
        "person": "text",
    }
    assert {field["name"]: field["label"] for field in row["fields"]}["title"] == label
    shown = json.dumps(row["fields"], ensure_ascii=False)
    assert not AN_ID.search(shown) and not AN_ISO_MOMENT.search(shown)


def test_the_details_keep_what_the_assistant_said_and_no_datum_as_sent(gateway, clock, worker, plan, eva):
    clock(NOON)
    question = waiting(worker, gateway, PLAN.name, CHORE, text="I will plan the call.")
    row = row_of(question, OWNER)
    assert row["details"] == "I will plan the call."
    for sent in ("1500", "True", "2026-11-02", "saas:3", "[{"):
        assert sent not in row["details"]


def test_a_record_is_named_only_for_whoever_may_read_it(gateway, clock, worker, plan, eva):
    # The names are read as the person who opens the inbox, never as the automation nor for somebody else: who may
    # answer it but may not read a person of the business sees the card leave her out — never by her id.
    clock(NOON)
    question = waiting(worker, gateway, PLAN.name, CHORE)
    assert values(row_of(question, OWNER))["person"] == "Eva Gil"
    other = row_of(question, NO_PEOPLE)
    assert "person" not in values(other)
    assert "saas:3" not in json.dumps(other, ensure_ascii=False)


def test_a_moment_is_said_at_the_businesss_hour(gateway, clock, worker, plan, eva, in_business_a):
    """The business's own zone (Settings › Business), in the hub whoever opens the inbox works in."""
    clock(NOON)
    Hub.objects.filter(pk=in_business_a.pk).update(name="Bar A", timezone="Atlantic/Canary")
    question = waiting(worker, gateway, PLAN.name, CHORE)
    with use_hub(Hub.objects.get(pk=in_business_a.pk)):
        assert values(row_of(question, OWNER))["due_at"] == "2 nov 2026, 9:00"


def test_a_booking_s_services_are_a_list_never_its_ids(gateway, clock, worker):
    # The symptom: «ask me first» with a booking said «Services: [{}]» and its professional by an id.
    clock(NOON)
    booking = {
        "customer": "Ana López",
        "services": [{"service_id": SERVICE}],
        "staff_id": MEMBER,
        "start": "2026-11-02T10:00:00+01:00",
        "source": "counter",
    }
    question = waiting(worker, gateway, "appointment.appointment.create", booking)
    row = row_of(question, OWNER)
    assert kinds(row)["services"] == "list"
    assert (values(row)["start"], values(row)["source"]) == ("2 nov 2026, 10:00", "Mostrador")
    assert "staff_id" not in values(row)
    assert "[{}]" not in row["details"] and SERVICE not in row["details"]


@pytest.mark.parametrize("language", ["es", "en"])
def test_a_booking_for_her_card_names_the_customer_once_never_by_the_phone_beside_it(gateway, clock, worker, language):
    # The symptom (WhatsApp's answer that books, WHATSAPP_INBOX-F21): the booking goes on her card and the assistant also
    # wrote her phone, which the write leaves aside beside the card; the card said «Cliente» twice, then the phone.
    clock(NOON)
    ana = Customer.objects.create(name="Ana López", phone="+34600111222")
    booking = {
        "customer_id": str(ana.id),
        "customer": "+34600111222",
        "services": [{"service_id": SERVICE}],
        "start": "2026-11-02T10:00:00+01:00",
        "source": "whatsapp",
    }
    question = waiting(worker, gateway, "appointment.appointment.create", booking)
    row = row_of(question, OWNER | {"customer.view"}, language)
    assert {name: value for name, value in values(row).items() if name.startswith("customer")} == {"customer_id": "Ana López"}
    labels = [field["label"] for field in row["fields"]]
    assert len(labels) == len(set(labels))
    assert "600111222" not in json.dumps(row["fields"])


def test_a_question_an_automation_step_asks_has_no_data_of_a_change(clock):
    # «Ask someone first» (FLOW-F28) asks with its own words: there is no change of the assistant to describe.
    from .conftest import make_run

    clock(NOON)
    flow = make_flow(trigger_kind=Flow.Trigger.MANUAL, steps=[{"id": "s1", "kind": "ask", "title": "Refund?"}])
    ran = make_run(flow, status="asking")
    question = Question.objects.create(
        run=ran, flow=flow, step_id="s1", title="Refund?", details="Ana, 15 €", expires_at=NOON + dt.timedelta(hours=72)
    )
    row = row_of(question, OWNER)
    assert (row["details"], row["fields"]) == ("Ana, 15 €", [])


# --- The action it waits on -----------------------------------------------------------------------------------------
# The card says the action first, as the History names it (``queries.reasons.action_label``), and its title, in the language
# of whoever reads it, never a bare «The assistant wants to change something in «Reservations»» — also for a question
# that was already waiting, since both come from the change it waits on, never from what was kept.

RESERVATION = "0192f0b2-4444-7000-8000-000000000004"


def waiting_in(worker, gateway, language: str, operation: str, arguments: dict) -> Question:
    """``waiting``, for an automation written in ``language``."""
    step = {"id": "s1", "kind": "assistant", "prompt": "Help {{input.name}}", "tools": [operation]}
    flow = make_flow(trigger_kind=Flow.Trigger.MANUAL, steps=[step], grants=[operation], language=language)
    gateway.reply(CHAT, json=wants(operation, arguments))
    ran = worker.request("flow.flow.run", {"id": str(flow.id), "input": {"name": "Ana"}})
    worker()
    return Question.objects.get(run_id=ran.id)


@pytest.mark.parametrize(
    ("operation", "arguments", "said"),
    [
        (
            "reservation.reservation.cancel",
            {"id": RESERVATION, "reason": "The guest called"},
            {"en": "Cancel a reservation", "es": "Anular una reserva"},
        ),
        (
            "reservation.reservation.create",
            {"guest_name": "Ana", "party_size": 4, "date": "2026-11-02", "time": "21:00"},
            {"en": "Create a reservation", "es": "Crear una reserva"},
        ),
        (
            "reservation.reservation.update",
            {"id": RESERVATION, "party_size": 6},
            {"en": "Change a reservation", "es": "Cambiar una reserva"},
        ),
    ],
)
def test_the_card_says_the_action_the_assistant_wants_in_the_readers_language(
    gateway, clock, worker, operation, arguments, said
):
    # The automation is written in Spanish; each person reads the same question in their own language.
    clock(NOON)
    question = waiting_in(worker, gateway, "es", operation, arguments)
    english, spanish = row_of(question, OWNER, "en"), row_of(question, OWNER, "es")
    assert (english["action"], spanish["action"]) == (said["en"], said["es"])
    assert english["title"] == "The assistant wants to change something in “Reservations”"
    assert spanish["title"] == "El asistente quiere cambiar algo en «Reservas»"
    for row in (english, spanish):
        assert operation not in json.dumps(row, ensure_ascii=False)


def test_a_booking_says_book_an_appointment(gateway, clock, worker):
    clock(NOON)
    booking = {"customer": "Ana López", "services": [{"service_id": SERVICE}], "staff_id": MEMBER,
               "start": "2026-11-02T10:00:00+01:00", "source": "counter"}
    question = waiting_in(worker, gateway, "en", "appointment.appointment.create", booking)
    assert row_of(question, OWNER, "es")["action"] == "Reservar una cita"
    assert row_of(question, OWNER, "en")["action"] == "Book an appointment"


def test_one_question_read_by_id_says_the_action_too(gateway, clock, worker):
    clock(NOON)
    question = waiting_in(worker, gateway, "en", "reservation.reservation.cancel", {"id": RESERVATION})
    found = run("flow.question.get", {"id": str(question.id)}, ctx_for(permissions=OWNER, language="es"))
    assert (found.action, found.title) == ("Anular una reserva", "El asistente quiere cambiar algo en «Reservas»")


def test_a_question_already_waiting_with_the_old_title_says_the_action(gateway, clock, worker):
    # One asked before this change kept only «… in «Reservations»», in the automation's language.
    clock(NOON)
    question = waiting_in(worker, gateway, "en", "reservation.reservation.cancel", {"id": RESERVATION})
    Question.objects.filter(pk=question.pk).update(title="The assistant wants to change something in «Reservations»")
    row = row_of(question, OWNER, "es")
    assert (row["action"], row["title"]) == ("Anular una reserva", "El asistente quiere cambiar algo en «Reservas»")


def test_an_action_without_its_own_words_is_still_said_with_its_app(gateway, clock, worker, plan):
    # ``task.task.plan`` has no words of its own in the History: its verb and its app, never empty nor its name.
    clock(NOON)
    question = waiting_in(worker, gateway, "en", PLAN.name, CHORE)
    for language, app in (("en", "Tasks"), ("es", "Tareas")):
        action = row_of(question, OWNER, language)["action"]
        assert app in action and action.strip()
        assert PLAN.name not in action


def test_an_action_that_is_gone_says_none_and_keeps_its_title(gateway, clock, worker, plan, monkeypatch):
    clock(NOON)
    question = waiting_in(worker, gateway, "en", PLAN.name, CHORE)
    monkeypatch.delitem(registry, PLAN.name)
    row = row_of(question, OWNER, "es")
    assert (row["action"], row["title"]) == ("", question.title)


def test_a_question_an_automation_step_asks_says_no_action_and_keeps_its_words(clock):
    # «Ask someone first» (FLOW-F28): its title is what whoever set up the automation wrote, untouched.
    from .conftest import make_run

    clock(NOON)
    flow = make_flow(trigger_kind=Flow.Trigger.MANUAL, steps=[{"id": "s1", "kind": "ask", "title": "Refund?"}])
    ran = make_run(flow, status="asking")
    question = Question.objects.create(
        run=ran, flow=flow, step_id="s1", title="Refund?", details="Ana, 15 €", expires_at=NOON + dt.timedelta(hours=72)
    )
    assert (row_of(question, OWNER, "en")["action"], row_of(question, OWNER, "en")["title"]) == ("", "Refund?")


# --- The run it cancels says the action too ----------------------------------------------------------------------
# A no, or nobody answering, cancelled the run with «Cancelled: Marta answered no to «The assistant wants to change
# something in «Reservations»».»: the History said that something was refused, never what. Now it names the action of
# the change, as the card does, in the language of whoever reads the History; an «Ask someone first» question keeps
# what was asked.


def history_of(flow: Flow, language: str):
    """The History of ``flow`` as a person whose screen is in ``language`` reads it: its runs and one by id."""
    ctx = ctx_for(language=language)
    [row] = run("flow.run.list", {"flow_id": str(flow.id)}, ctx).rows
    return row.error_message, run("flow.run.get", {"id": str(row.id)}, ctx).error_message


def test_a_no_to_the_assistant_s_change_names_its_action_in_the_readers_language(gateway, clock, worker):
    clock(NOON)
    question = waiting_in(worker, gateway, "es", "reservation.reservation.cancel", {"id": RESERVATION})
    worker.request("flow.question.answer", {"id": str(question.id), "approve": False})
    assert history_of(question.flow, "en") == ("Cancelled: tester answered no to “Cancel a reservation”.",) * 2
    assert history_of(question.flow, "es") == ("Cancelada: tester contestó que no a «Anular una reserva».",) * 2


def test_nobody_answering_the_assistant_s_change_names_its_action_in_the_readers_language(gateway, clock, worker):
    from live.context import system_context

    from .conftest import A

    clock(NOON)
    question = waiting_in(worker, gateway, "en", "appointment.appointment.create", {"customer": "Ana López"})
    clock(NOON + dt.timedelta(hours=72))
    assert run("flow.question.expire_due", {}, system_context(A)).count == 1
    assert history_of(question.flow, "es") == ("Cancelada: nadie contestó a tiempo «Reservar una cita».",) * 2
    assert history_of(question.flow, "en") == ("Cancelled: nobody answered “Book an appointment” in time.",) * 2


def test_a_no_to_a_change_whose_action_is_gone_says_what_was_kept(gateway, clock, worker, plan, monkeypatch):
    clock(NOON)
    question = waiting_in(worker, gateway, "en", PLAN.name, CHORE)
    worker.request("flow.question.answer", {"id": str(question.id), "approve": False})
    monkeypatch.delitem(registry, PLAN.name)
    said = f"Cancelada: tester contestó que no a «{question.title}»."
    assert history_of(question.flow, "es") == (said, said)


def test_a_no_to_an_ask_someone_first_question_keeps_what_was_asked(clock):
    clock(NOON)
    flow = make_flow(language="es", trigger_kind=Flow.Trigger.MANUAL, steps=[{"id": "s1", "kind": "ask", "title": "Refund?"}])
    ran = run("flow.flow.run", {"id": str(flow.id), "input": {}})
    question = Question.objects.get(run_id=ran.id)
    run("flow.question.answer", {"id": str(question.id), "approve": False})
    assert history_of(flow, "en") == ("Cancelled: tester answered no to “Refund?”.",) * 2


def test_an_ask_someone_first_question_after_the_assistant_s_turn_says_no_action(clock, plan):
    # The step that asks decides, never what the run keeps: a run whose turn still holds a change of the assistant
    # and asks a person at an «Ask someone first» step (FLOW-F28) says no action, on the card and in the History.
    from .conftest import make_run

    clock(NOON)
    steps = [{"id": "s1", "kind": "assistant", "prompt": "Help", "tools": [PLAN.name]}, {"id": "s2", "kind": "ask", "title": "Refund?"}]
    flow = make_flow(trigger_kind=Flow.Trigger.MANUAL, steps=steps, grants=[PLAN.name])
    held = {TURN: {"proposal": {"operation": PLAN.name, "arguments": json.dumps(CHORE)}}}
    ran = make_run(flow, status="asking", step_index=1, outputs=held)
    question = Question.objects.create(
        run=ran, flow=flow, step_id="s2", title="Refund?", details="", expires_at=NOON + dt.timedelta(hours=72)
    )
    assert (row_of(question, OWNER, "en")["action"], row_of(question, OWNER, "en")["title"]) == ("", "Refund?")
    run("flow.question.answer", {"id": str(question.id), "approve": False})
    assert history_of(flow, "en") == ("Cancelled: tester answered no to “Refund?”.",) * 2
