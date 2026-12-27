"""Two deliveries at once: real sessions in threads, real row locks (WORKBOOK «Una sola ejecución por
aviso»). The same event handed over twice at the same moment starts one run per automation; two
workers firing the due schedules at once start each one once. An automation deleted while it is
being looked up answers what was read or «not found», never a 500 nor a change on the deleted one."""

import datetime as dt
import json
import threading
import uuid
from contextlib import contextmanager
from zoneinfo import ZoneInfo

import pytest
from django.db import connections
from live.context import system_context
from live.errors import NotFound
from live.models import OutboxEvent
from live.operations import atomic
from psycopg.errors import LockNotAvailable

from apps.flow import events
from apps.flow.models import Flow, FlowRun
from apps.task.models import Task
from base.tenancy.context import current_alias
from base.tenancy.tests.concurrency import at_once

from .conftest import A, HUB_DB_COMMITTED, TASK_STEP, due_daily_flow, make_flow, run

#: Several sessions of the business at once, each committing: its plan has room for them all.
pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("plan_with_room")]

MADRID = ZoneInfo("Europe/Madrid")


def test_the_same_event_delivered_twice_at_once_runs_once():
    first = make_flow("First")
    second = make_flow("Second")
    event_id = uuid.uuid7()
    deliver = lambda: events.react(A, "customer.customer.created", {"id": "c"}, event_id=event_id)  # noqa: E731
    results = at_once(deliver, deliver, deliver)
    assert not [result for result in results if isinstance(result, Exception)], results
    # Each automation is started by whichever delivery locked it first; the others skip it.
    assert sum(result.started for result in results) == 2
    assert sum(result.skipped for result in results) == 4
    assert FlowRun.objects.filter(flow=first).count() == 1
    assert FlowRun.objects.filter(flow=second).count() == 1
    assert Task.objects.count() == 2


def test_two_workers_fire_a_due_schedule_once(monkeypatch):
    flow = due_daily_flow(monkeypatch)
    fire = lambda: run("flow.schedule.fire_due", {}, system_context(A))  # noqa: E731
    results = at_once(fire, fire)
    assert not [result for result in results if isinstance(result, Exception)], results
    assert sum(result.count for result in results) == 1
    assert FlowRun.objects.filter(flow=flow).count() == 1


def test_two_workers_resume_each_waiting_run_once(monkeypatch):
    # `resume_due` claims its runs with SKIP LOCKED.
    from django.utils import timezone

    start = dt.datetime(2026, 10, 15, 12, 0, tzinfo=MADRID)
    monkeypatch.setattr(timezone, "now", lambda: start)
    make_flow(steps=[{"id": "s1", "kind": "delay", "seconds": 60}, {"id": "s2", "kind": "command", "operation": "task.task.create", "params": {"title": "After"}}])
    for n in range(3):
        events.react(A, "customer.customer.created", {"id": str(n)}, event_id=uuid.uuid7())
    assert FlowRun.objects.filter(status=FlowRun.Status.WAITING).count() == 3
    monkeypatch.setattr(timezone, "now", lambda: start + dt.timedelta(minutes=2))
    resume = lambda: run("flow.run.resume_due", {}, system_context(A))  # noqa: E731
    results = at_once(resume, resume)
    assert not [result for result in results if isinstance(result, Exception)], results
    assert sum(result.count for result in results) == 3
    assert FlowRun.objects.filter(status=FlowRun.Status.SUCCEEDED).count() == 3
    assert Task.objects.filter(title="After").count() == 3


# An automation deleted while it is being looked up: the lookup found it and then loaded it again by its id, so a
# deletion committed between the two either raised DoesNotExist (a 500) or handed back the automation that was just
# deleted. Each case lands the deletion there, both the business's «Delete» (the row stays, marked deleted) and the Hub
# admin's (the row goes).

DELETIONS = ["operation", "row"]


def delete(flow, how: str) -> None:
    """Deletes ``flow`` in this session, giving up at once on a row another session has locked. The lock
    timeout is the transaction's (SET LOCAL): a session-level one would go back to the pool with the
    connection and reach the tests after this one (the autouse fixture of conftest.py fails a test that leaves it)."""
    with atomic():
        with connections[current_alias()].cursor() as cursor:
            cursor.execute("SET LOCAL lock_timeout = '300ms'")
        if how == "operation":
            run("flow.flow.delete", {"id": str(flow.id)})
        else:
            # What the Hub admin's «Delete» does: ModelAdmin.delete_model is the row's delete().
            Flow.objects.get(pk=flow.pk).delete()


@contextmanager
def deleted_after_the_first_read_of(flow, how: str):
    """Commits the deletion of ``flow`` in another session right after the first statement of this one
    that reads the automations: a deletion landing in the middle of a lookup, every time."""
    table = f'"{Flow._meta.db_table}"'
    deletions: list = []

    def wrapper(execute, sql, params, many, context):
        result = execute(sql, params, many, context)
        if not deletions and sql.lstrip().upper().startswith("SELECT") and table in sql:
            deletions.extend(at_once(lambda: delete(flow, how)))
        return result

    with connections[current_alias()].execute_wrapper(wrapper):
        yield deletions


def outcome(deletions) -> list[str]:
    """«ok» for a deletion that landed, «locked» for one this session's lock kept out."""

    def one(result):
        if not isinstance(result, Exception):
            return "ok"
        cause = result
        while cause is not None and not isinstance(cause, LockNotAvailable):
            cause = cause.__cause__
        return "locked" if cause is not None else repr(result)

    return [one(result) for result in deletions]


def events_since(before: int) -> list[str]:
    return list(OutboxEvent.objects.order_by("id").values_list("name", flat=True)[before:])


@pytest.mark.parametrize("how", DELETIONS)
def test_an_automation_deleted_while_its_detail_is_read_is_never_a_server_error(how):
    flow = make_flow("Welcome")
    with deleted_after_the_first_read_of(flow, how) as deletions:
        detail = run("flow.flow.detail", {"id": str(flow.id)})
    assert outcome(deletions) == ["ok"]
    # The automation as it was read, before the deletion: one moment, never half of each.
    assert (detail.id, detail.name, detail.enabled) == (flow.id, "Welcome", True)
    # What the deletion's event runs next: not found, and the open detail says so.
    with pytest.raises(NotFound) as error:
        run("flow.flow.detail", {"id": str(flow.id)})
    assert (error.value.code, error.value.status) == ("not_found", 404)


@pytest.mark.parametrize("how", DELETIONS)
def test_an_automation_deleted_between_its_name_and_its_detail_is_not_found(how):
    flow = make_flow("Welcome")
    with deleted_after_the_first_read_of(flow, how) as deletions:
        with pytest.raises(NotFound) as error:
            run("flow.flow.detail", {"flow": "welcome"})
    assert (outcome(deletions), error.value.code, error.value.status) == (["ok"], "not_found", 404)


def test_an_automation_deleted_while_it_is_tried_is_never_a_server_error():
    flow = make_flow("Welcome", grants=["task.task.create"])
    data = {"id": str(flow.id), "document": json.dumps({"trigger": {"kind": "manual"}, "steps": [TASK_STEP]})}
    expected = run("flow.flow.test", data)
    with deleted_after_the_first_read_of(flow, "row") as deletions:
        tried = run("flow.flow.test", data)
    # Tried with the permissions it had when it was read.
    assert (outcome(deletions), tried) == (["ok"], expected)


LATE_COMMANDS = [
    ("flow.flow.update", {"name": "Renamed"}),
    ("flow.flow.set_enabled", {"enabled": True}),
    ("flow.flow.grant", {"operations": []}),
    ("flow.flow.duplicate", {}),
    ("flow.flow.delete", {}),
    ("flow.flow.run", {}),
]


@pytest.mark.parametrize("how", DELETIONS)
@pytest.mark.parametrize(("name", "data"), LATE_COMMANDS, ids=[name for name, _ in LATE_COMMANDS])
def test_a_command_on_an_automation_deleted_after_its_name_was_found_is_not_found(name, data, how):
    flow = make_flow("Welcome")
    before = OutboxEvent.objects.count()
    with deleted_after_the_first_read_of(flow, how) as deletions:
        with pytest.raises(NotFound) as error:
            run(name, {"flow": "welcome", **data})
    assert (outcome(deletions), error.value.code, error.value.status) == (["ok"], "not_found", 404)
    # Nothing done on the deleted automation: no copy, no run, no event of the late command.
    assert events_since(before) == (["flow.flow.deleted"] if how == "operation" else [])
    assert [(f.name, f.enabled, f.deleted_at is None) for f in Flow.objects.all()] == (
        [("Welcome", False, False)] if how == "operation" else []
    )
    assert FlowRun.objects.count() == 0


@pytest.mark.parametrize("how", DELETIONS)
def test_a_command_by_id_locks_its_automation_in_the_read_that_finds_it(how):
    flow = make_flow("Welcome")
    with deleted_after_the_first_read_of(flow, how) as deletions:
        renamed = run("flow.flow.update", {"id": str(flow.id), "name": "Renamed"})
    # The deletion arrives once the automation is found, and waits for the edit instead of slipping in
    # before it: the edit is never made on an automation that is already gone.
    assert (outcome(deletions), renamed.name) == (["locked"], "Renamed")
    assert [(f.name, f.deleted_at is None) for f in Flow.objects.all()] == [("Renamed", True)]


# «Ask someone first» (FLOW-F29, FLOW-F30): whatever decides it at once, it is decided once.


def _asking(hours=1):
    from apps.flow.models import Question

    flow = make_flow(trigger_kind=Flow.Trigger.MANUAL, steps=[{"id": "s1", "kind": "ask", "title": "Go?", "hours": hours}, TASK_STEP | {"id": "s2"}])
    ran = run("flow.flow.run", {"id": str(flow.id)})
    return Question.objects.get(run_id=ran.id)


def test_two_people_answering_one_question_at_once_carry_the_run_on_once():
    question = _asking()
    answer = lambda: run("flow.question.answer", {"id": str(question.id), "approve": True})  # noqa: E731
    results = at_once(answer, answer)
    refused = [result for result in results if isinstance(result, Exception)]
    assert [getattr(error, "code", error) for error in refused] == ["flow.question_decided"], results
    assert Task.objects.count() == 1
    assert FlowRun.objects.get(pk=question.run_id).status == FlowRun.Status.SUCCEEDED


def test_an_answer_overtaken_by_the_sweep_does_nothing(monkeypatch):
    from django.utils import timezone

    start = dt.datetime(2026, 10, 15, 12, 0, tzinfo=MADRID)
    monkeypatch.setattr(timezone, "now", lambda: start)
    question = _asking()
    monkeypatch.setattr(timezone, "now", lambda: start + dt.timedelta(hours=1))
    answer = lambda: run("flow.question.answer", {"id": str(question.id), "approve": True})  # noqa: E731
    sweep = lambda: run("flow.question.expire_due", {}, system_context(A))  # noqa: E731
    results = at_once(answer, sweep)
    # Past its time the answer is refused whoever goes first; the sweep closes it (now or at the next minute).
    assert getattr(results[0], "code", results[0]) == "flow.question_expired", results
    assert not Task.objects.exists()
    run("flow.question.expire_due", {}, system_context(A))
    assert FlowRun.objects.get(pk=question.run_id).status == FlowRun.Status.CANCELLED



def test_an_answer_given_in_time_is_not_closed_by_the_sweep_that_lands_in_the_middle(monkeypatch):
    # The answer reads the question a minute before its time; the sweep, a minute after, lands between the
    # answer's reads and its writes. The answer holds the run and the question, so the sweep leaves them
    # (SKIP LOCKED, or kept out by the question's lock) and the run is carried on once, never also closed.
    from django.utils import timezone

    from apps.flow.models import Question

    start = dt.datetime(2026, 10, 15, 12, 0, tzinfo=MADRID)
    clock = threading.local()
    monkeypatch.setattr(timezone, "now", lambda: getattr(clock, "now", start))
    question = _asking()
    table = f'"{Question._meta.db_table}"'
    sweeps: list = []

    def sweep():
        clock.now = start + dt.timedelta(hours=1, minutes=1)
        with atomic():
            with connections[current_alias()].cursor() as cursor:
                cursor.execute("SET LOCAL lock_timeout = '300ms'")
            return run("flow.question.expire_due", {}, system_context(A))

    def answer():
        clock.now = start + dt.timedelta(minutes=59)
        reads: list[str] = []

        def wrapper(execute, sql, params, many, context):
            result = execute(sql, params, many, context)
            if sql.lstrip().upper().startswith("SELECT") and table in sql:
                reads.append(sql)
                if len(reads) == 2:  # the answer's own read of the question, after the automation and its run
                    sweeps.extend(at_once(sweep))
            return result

        with connections[current_alias()].execute_wrapper(wrapper):
            return run("flow.question.answer", {"id": str(question.id), "approve": True})

    before = OutboxEvent.objects.count()
    answered = at_once(answer)[0]
    assert not isinstance(answered, Exception), answered
    assert len(sweeps) == 1
    assert outcome(sweeps) == ["locked"] or sweeps[0].count == 0, sweeps
    assert Task.objects.count() == 1
    assert FlowRun.objects.get(pk=question.run_id).status == FlowRun.Status.SUCCEEDED
    assert Question.objects.get(pk=question.id).status == Question.Status.APPROVED
    assert events.QUESTION_EXPIRED not in events_since(before)


def test_two_people_turning_the_same_recipe_on_at_once_build_one_automation():
    # FLOW-F33: one of them builds the automation and the others find it.
    turn_on = lambda: run("flow.recipe.enable", {"recipe": "appointment/customer_cancelled"})  # noqa: E731
    results = at_once(turn_on, turn_on, turn_on)
    assert not [result for result in results if isinstance(result, Exception)], results
    assert sorted(result.created for result in results) == [False, False, True]
    assert len({result.flow.id for result in results}) == 1
    flow = Flow.objects.get(recipe="appointment/customer_cancelled")
    assert (flow.enabled, flow.grants) == (True, ["task.task.create"])
    assert OutboxEvent.objects.filter(name="flow.flow.created").count() == 1


# The same attempt sent three times at once: its answer was lost and the screen sent it again (FLOW-F09, F06, F15).

ATTEMPT = "attempt-0190c5a0-0012"


def made_once(results, name: str) -> set:
    assert not [result for result in results if isinstance(result, Exception)], results
    assert OutboxEvent.objects.filter(name=name).count() == 1
    return {result.id for result in results}


def test_an_automation_sent_three_times_at_once_by_the_same_attempt_is_created_once():
    data = {"name": "Weekly order", "steps": [TASK_STEP], "attempt_key": ATTEMPT}
    results = at_once(*(lambda: run("flow.flow.create", data) for _ in range(3)))
    assert made_once(results, "flow.flow.created") == {Flow.objects.get().id}


def test_a_copy_sent_three_times_at_once_by_the_same_attempt_is_made_once():
    original = make_flow("Welcome")
    data = {"id": str(original.id), "attempt_key": ATTEMPT}
    results = at_once(*(lambda: run("flow.flow.duplicate", data) for _ in range(3)))
    assert made_once(results, "flow.flow.created") == {Flow.objects.get(name="Copy of Welcome").id}


def test_a_run_sent_three_times_at_once_by_the_same_attempt_runs_once():
    flow = make_flow(trigger_kind=Flow.Trigger.MANUAL)
    data = {"id": str(flow.id), "attempt_key": ATTEMPT}
    results = at_once(*(lambda: run("flow.flow.run", data) for _ in range(3)))
    assert made_once(results, "flow.run.started") == {FlowRun.objects.get().id}
    assert Task.objects.count() == 1
