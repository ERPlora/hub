"""FLOW-F40: whoever may answer a question an automation waits on is told by the Hub's bell and by the installed app.

base's own ``base.bell.counters`` and ``base.notice.list`` run for real over what FlowConfig declares: the bell counts
exactly what «Waiting for your answer» shows that person, leads there and forgets a question answered, expired or
cancelled; the device is told of each question once, by when it was asked.
"""

import datetime as dt
import json

import psycopg
import pytest
from django.apps import apps
from django.utils import timezone
from live.context import system_context
from live.live_registry import live_registry
from live.models import OutboxEvent
from live.operations import get
from live.outbox import channel_for

from apps.flow import events
from apps.flow.models import Flow, Question
from apps.flow.queries.reads import TURN
from base.schemas.bell import BellCountersIn
from base.schemas.home import NoticeListIn
from base.tenancy.context import use_hub
from base.tests.bell_counters import assert_counter_follows_its_events_and_shows_its_icon

from .conftest import A, B, HUB_DB, HUB_DB_COMMITTED, NOON, ctx_for, make_flow, run

COUNTER = {
    "key": "flow.waiting_for_you",
    "app": "flow",
    "count": 1,
    "route": "/flow/automations",
    "label": "Automations waiting for your answer",
    "icon": "ion:sync-outline",
    "severity": "warning",
    "title": "1 automation is waiting for your answer",
    "body": "Nothing goes ahead until you say yes or no.",
    "action_label": "Answer now",
}


def ask(title: str = "Go?", role: str = "", *, name: str = "Refunds", hours: int = 72) -> Question:
    """The question an automation leaves, asked of ``role`` ('' = whoever runs the business)."""
    step = {"id": "s1", "kind": "ask", "title": title, "role": role, "hours": hours}
    flow = make_flow(name=name, trigger_kind=Flow.Trigger.MANUAL, steps=[step])
    ran = run("flow.flow.run", {"id": str(flow.id)})
    return Question.objects.get(run_id=ran.id)


def bell(ctx=None) -> dict | None:
    counters = get("base.bell.counters")(ctx or ctx_for(), BellCountersIn()).model_dump(mode="json")["counters"]
    return next((row for row in counters if row["app"] == "flow"), None)


def counted(ctx=None) -> int:
    return (bell(ctx) or {"count": 0})["count"]


def notices(ctx=None) -> list[dict]:
    told = get("base.notice.list")(ctx or ctx_for(), NoticeListIn()).model_dump(mode="json")
    return [row for row in told["notices"] if row["app"] == "flow"]


def sources(ctx) -> list[str]:
    return get("base.notice.list")(ctx, NoticeListIn()).model_dump(mode="json")["sources"]


# --- The bell ----------------------------------------------------------------------------------------


@HUB_DB
def test_the_bell_counts_the_question_says_until_when_and_leads_to_waiting_for_your_answer():
    assert bell() is None
    question = ask()
    row = bell()
    assert dt.datetime.fromisoformat(row.pop("due")) == question.expires_at
    assert row == COUNTER


@HUB_DB
def test_its_deadline_is_that_of_the_first_question_to_expire():
    ask(hours=72)
    first = ask(hours=2)
    assert dt.datetime.fromisoformat(bell()["due"]) == first.expires_at


@HUB_DB
@pytest.mark.parametrize(
    ("many", "language", "title"),
    [
        (1, "es", "1 automatización espera tu respuesta"),
        (2, "es", "2 automatizaciones esperan tu respuesta"),
        (2, "en", "2 automations are waiting for your answer"),
    ],
)
def test_it_says_how_many_in_the_person_s_language(many, language, title):
    for _ in range(many):
        ask()
    assert bell(ctx_for(language=language))["title"] == title


@HUB_DB
def test_in_spanish_it_says_what_waits_and_its_button():
    ask()
    row = bell(ctx_for(language="es"))
    assert (row["label"], row["body"], row["action_label"]) == (
        "Automatizaciones que esperan tu respuesta",
        "Nada sigue adelante hasta que digas que sí o que no.",
        "Contestar ahora",
    )


@HUB_DB
def test_each_person_is_told_only_of_what_they_may_answer():
    for role in ("", "manager", "employee"):
        ask(f"Of {role or 'the owner'}?", role)
    told = {role: (counted(ctx_for(role)), len(notices(ctx_for(role)))) for role in ROLES}
    assert told == {"hub_owner": (3, 3), "hub_admin": (3, 3), "hub_manager": (2, 2), "hub_employee": (1, 1)}
    for role in ROLES:
        assert counted(ctx_for(role)) == len(run("flow.question.list", {}, ctx_for(role)).rows), role
    nobody = ctx_for(permissions={"base.view_home"})
    assert (bell(nobody), notices(nobody)) == (None, [])


ROLES = ("hub_owner", "hub_admin", "hub_manager", "hub_employee")


# --- What refreshes it: every change of the number records one of its events ---------------------------


def answer(question: Question, approve: bool = True) -> None:
    run("flow.question.answer", {"id": str(question.id), "approve": approve})


def expire(question: Question) -> None:
    past = timezone.now() - dt.timedelta(minutes=1)
    Question.objects.filter(pk=question.pk).update(expires_at=past)
    type(question.run).objects.filter(pk=question.run_id).update(resume_at=past)
    run("flow.question.expire_due", {}, system_context(A))


def delete_the_automation(question: Question) -> None:
    run("flow.flow.delete", {"id": str(question.flow_id)})


@HUB_DB
@pytest.mark.parametrize(
    "closes", [answer, lambda question: answer(question, approve=False), expire, delete_the_automation],
    ids=["yes", "no", "expired", "deleted"],
)
def test_a_question_closed_leaves_the_bell_and_the_device_with_an_event_that_refreshes_them(closes):
    question = ask()
    assert (counted(), len(notices())) == (1, 1)
    seen = set(OutboxEvent.objects.values_list("id", flat=True))

    closes(question)

    recorded = set(OutboxEvent.objects.exclude(id__in=seen).values_list("name", flat=True))
    assert (bell(), notices()) == (None, [])
    assert recorded & set(apps.get_app_config("flow").bell[0].refresh_on)


@HUB_DB
def test_a_question_asked_records_an_event_that_refreshes_the_bell_and_the_device():
    ask()
    recorded = set(OutboxEvent.objects.values_list("name", flat=True))
    config = apps.get_app_config("flow")
    assert recorded & set(config.bell[0].refresh_on) == {events.QUESTION_ASKED}
    assert recorded & set(config.notices[0].refresh_on) == {events.QUESTION_ASKED}


def test_the_counter_and_the_notice_follow_events_of_the_app_and_show_a_registered_icon():
    config = apps.get_app_config("flow")
    [counter], [notice] = config.bell, config.notices
    assert_counter_follows_its_events_and_shows_its_icon(counter, events.ALL)
    assert set(notice.refresh_on) <= set(live_registry.subscribable[notice.operation])
    assert (counter.permission, notice.permission) == ("flow.answer", "flow.answer")


# --- The device's notices -------------------------------------------------------------------------------


@HUB_DB
def test_the_device_says_which_automation_asks_and_what():
    question = ask("Refund 12,50 € to Ana?", name="Big refunds")
    [told] = notices(ctx_for(language="es"))
    assert dt.datetime.fromisoformat(told.pop("at")) == question.created_at
    assert told == {
        "key": "flow.waiting_for_you",
        "app": "flow",
        "id": str(question.id),
        "title": "Una automatización espera tu respuesta",
        "body": "Big refunds · Refund 12,50 € to Ana?",
        "route": "/flow/automations",
    }


@HUB_DB
@pytest.mark.parametrize(("language", "action"), [("en", "Create a task"), ("es", "Crear una tarea")])
def test_a_change_the_assistant_wants_is_told_by_its_action_in_the_reader_s_language(language, action):
    question = ask(name="Follow up")
    waiting = question.run
    waiting.definition = {"steps": [{"id": "s1", "kind": "assistant", "prompt": "Help", "tools": ["task.task.create"]}]}
    waiting.outputs = {TURN: {"proposal": {"operation": "task.task.create", "arguments": "{}"}}}
    waiting.save(update_fields=["definition", "outputs"])
    [told] = notices(ctx_for(language=language))
    assert told["body"] == f"Follow up · {action}"


@HUB_DB
def test_the_newest_question_comes_first_as_many_as_asked_for_and_only_the_last_day_s(clock):
    clock(NOON - dt.timedelta(hours=30))
    ask("Yesterday?")
    clock(NOON - dt.timedelta(hours=1))
    ask("Before?")
    clock(NOON)
    ask("Now?")

    def asked(**data):
        return [row.asks for row in run("flow.question.notices", data).rows]

    assert asked() == ["Now?", "Before?"]
    assert asked(limit=1) == ["Now?"]
    assert asked(since=NOON - dt.timedelta(hours=48)) == ["Now?", "Before?", "Yesterday?"]
    # Old news for the device, but still waiting: the bell counts it.
    assert counted() == 3


@HUB_DB
def test_whoever_may_answer_hears_it_so_the_app_asks_to_notify():
    assert "flow.waiting_for_you" in sources(ctx_for("hub_employee"))
    assert sources(ctx_for(permissions={"base.view_home"})) == []


# --- Two businesses ------------------------------------------------------------------------------------


@HUB_DB_COMMITTED
def test_a_question_asked_in_b_re_runs_the_bell_and_the_notices_of_b_and_tells_a_nothing(db_dsn, hub_b):
    with psycopg.connect(db_dsn, autocommit=True) as on_a, psycopg.connect(db_dsn, autocommit=True) as on_b:
        on_a.execute(f"LISTEN {channel_for(A)}")
        on_b.execute(f"LISTEN {channel_for(B)}")
        with use_hub(hub_b):
            step = {"id": "s1", "kind": "ask", "title": "Go?"}
            flow = make_flow(trigger_kind=Flow.Trigger.MANUAL, steps=[step])
            run("flow.flow.run", {"id": str(flow.id)}, ctx_for(scope=B))
            assert counted(ctx_for(scope=B)) == 1
        heard = {name for note in on_b.notifies(timeout=1.0) for name in json.loads(note.payload)["events"]}
        assert {"base.bell.counters", "base.notice.list"} <= live_registry.affected(heard)
        assert list(on_a.notifies(timeout=0.3)) == []
    assert (bell(), notices()) == (None, [])
