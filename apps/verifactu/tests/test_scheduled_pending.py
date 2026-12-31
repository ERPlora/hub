"""When the queue's pass has something to do (VERIFACTU-F20).

The task ``process_queue`` names, as its ``pending``, ``verifactu.contingency.next_pass``: the first time a pass of the
queue (``verifactu.contingency.process``) would act, read from the same records and control rows the pass takes. Each
chain goes out once any record of its next sending is due, so one just sealed takes the ones that failed before it along,
and the AEAT's wait between sends is over. A chain led by a refusal of the gateway goes out only after a change or a person's
retry, so it says no time once every record of it says that refusal. A chain the route or the server keeps waiting
keeps the minute of the task, as before. So the worker never enters the business for the queue while nothing is to
be sent, and sealing a record records its event, whose notice brings the visit that works the time out again.

Each case is checked against the real pass, run as the system on a clock held still: a moment before the time the
query says the pass changes nothing, and at that time it does. The gateway is ``gateway_answers``: nothing leaves the
machine and nothing reaches the AEAT.
"""

import datetime as dt

import pytest
from django.utils import timezone
from live.context import system_context
from live.operations import get

from apps.verifactu import gateway, xsd
from apps.verifactu.models.chains import SendControl
from apps.verifactu.models.config import Environment
from apps.verifactu.models.records import Record, backoff
from apps.verifactu.queries import scheduled_pending
from apps.verifactu.services import sending
from apps.verifactu.tests.conftest import FIXTURES, HUB_DB, A, after_commit, answering, ctx_for, run, ticket
from apps.verifactu.tests.test_fiscal_backlog import record
from base import scheduler
from base.models.scheduler import TaskSchedule

pytestmark = HUB_DB

NEXT = "verifactu.contingency.next_pass"
PASS = "verifactu.contingency.process"
TASK = "process_queue"
EVERY_MINUTE = "* * * * *"
VERIFACTU = frozenset({"verifactu"})
MOMENT = dt.timedelta(microseconds=1)

UNREACHABLE = gateway.Reply(kind=gateway.UNREACHABLE, message="The gateway could not be reached.")
NO_ANSWER = gateway.Reply(kind=gateway.UNKNOWN, message="The request left and no answer came back.")
REFUSAL = gateway.Reply(kind=gateway.REFUSED, code="verifactu_gateway.refused", message="HTTP 422: refused.")


def fault(payload) -> gateway.Reply:
    """The AEAT's real SOAP fault (4104): it refuses the sending, not its records."""
    body = FIXTURES.joinpath("play_reviewer_seeded_answer_2026-09-23.xml").read_text()
    return gateway.Reply(kind=gateway.ANSWERED, aeat_status=500, aeat_body=body)


def rejection(payload) -> gateway.Reply:
    """The AEAT's real answer, its line turned into a rejection (1189)."""
    reply = answering("alta_2007_aceptado_con_errores_2026-08-02.xml")(payload)
    body = reply.aeat_body.replace(">AceptadoConErrores<", ">Incorrecto<").replace(">2007<", ">1189<")
    return gateway.Reply(kind=gateway.ANSWERED, aeat_status=200, aeat_body=body)


def first() -> dt.datetime | None:
    return run(NEXT, {}, system_context(A)).at


def sealed() -> Record:
    """A ticket issued in business A, its record sealed at the emission."""
    return Record.objects.get(invoice_id=ticket().id)


def queue_pass():
    """The queue's pass as the scheduled task runs it, as the system, and what it leaves for after its COMMIT."""
    with after_commit():
        run(PASS, {}, system_context(A))


def after(gateway_answers, reply) -> None:
    """One pass of the queue, the gateway answering ``reply``."""
    gateway_answers.set(reply)
    queue_pass()


def queue(gateway_answers) -> tuple:
    """What a pass can change: every record's state in the queue, and the calls to the gateway."""
    rows = Record.objects.order_by("issuer_nif", "environment", "sequence").values_list(
        "status", "attempts", "next_attempt_at", "wait_reason", "wait_detail", "transmitted_at"
    )
    return list(rows), len(gateway_answers.calls)


def acts_at(moment: dt.datetime, gateway_answers, monkeypatch) -> bool:
    """Whether the real pass, run with the clock at ``moment``, changes anything or calls the gateway."""
    before = queue(gateway_answers)
    with monkeypatch.context() as clock:
        clock.setattr(timezone, "now", lambda: moment)
        queue_pass()
    return queue(gateway_answers) != before


def next_run() -> dt.datetime | None:
    return TaskSchedule.objects.get(app_label="verifactu", name=TASK).next_run


# ── The states of the queue, built by the real operations and passes ────────────────────────────────────────────────


def just_sealed(gateway_answers) -> None:
    sealed()


def unreachable(gateway_answers) -> None:
    sealed()
    after(gateway_answers, UNREACHABLE)


def without_answer(gateway_answers) -> None:
    sealed()
    after(gateway_answers, NO_ANSWER)


def faulted(gateway_answers) -> None:
    sealed()
    after(gateway_answers, fault)


def retry_with_records_behind(gateway_answers) -> None:
    unreachable(gateway_answers)
    sealed()


def inside_the_aeats_wait(gateway_answers) -> None:
    sealed()
    after(gateway_answers, answering())
    sealed()


def refused(gateway_answers) -> None:
    sealed()
    after(gateway_answers, REFUSAL)


def sealed_behind_a_refusal(gateway_answers) -> None:
    refused(gateway_answers)
    sealed()


def refusal_told_to_the_records_behind(gateway_answers) -> None:
    sealed_behind_a_refusal(gateway_answers)
    queue_pass()


def behind_a_newer_refusal(gateway_answers) -> None:
    """A chain longer than one sending, its first records refused again for another reason: the records beyond them
    still say the older one (here, the first record alone stands for the records of that sending)."""
    refusal_told_to_the_records_behind(gateway_answers)
    first_sent = Record.objects.order_by("sequence").first()
    Record.objects.filter(pk=first_sent.pk).update(wait_detail="verifactu_gateway.refused: HTTP 413: too large.")


def accepted(gateway_answers) -> None:
    sealed()
    after(gateway_answers, answering())


def accepted_with_errors(gateway_answers) -> None:
    sealed()
    after(gateway_answers, answering("alta_2007_aceptado_con_errores_2026-08-02.xml"))


def rejected(gateway_answers) -> None:
    sealed()
    after(gateway_answers, rejection)


def empty(gateway_answers) -> None:
    pass


#: What waits for a time to come: the retry after a failed send, and the AEAT's wait between sends.
WAITS = {
    "a send the gateway could not reach": unreachable,
    "a send that left without an answer": without_answer,
    "a fault of the AEAT": faulted,
    "the AEAT's wait between two sends": inside_the_aeats_wait,
}
#: What the next pass does whenever it comes: send a record just sealed, say the refusal on a record sealed behind it.
AT_ONCE = {
    "a record just sealed": just_sealed,
    "a record sealed behind one that failed": retry_with_records_behind,
    "a record sealed behind a refusal": sealed_behind_a_refusal,
    "a record behind a newer refusal": behind_a_newer_refusal,
}
#: What no pass ever acts on by itself.
NOTHING = {
    "an empty queue": empty,
    "accepted": accepted,
    "accepted with errors": accepted_with_errors,
    "rejected": rejected,
    "a refusal of the gateway": refused,
    "a refusal told to the records sealed behind it": refusal_told_to_the_records_behind,
}


# ── The declaration ───────────────────────────────────────────────────────────────────────────────────────────────────


def test_the_queue_runs_on_demand_at_most_every_minute():
    [task] = [task for task in scheduler.tasks() if task.app_label == "verifactu"]

    assert (task.name, task.operation, task.cron, task.pending) == (TASK, PASS, EVERY_MINUTE, NEXT)


def test_only_the_system_reads_when_it_has_work():
    op = get(NEXT)

    assert (op.kind, op.expose_api) == ("query", False)
    assert not ctx_for("hub_owner").has(op.permission)
    assert system_context(A).has(op.permission)


def test_it_reads_a_refusal_as_the_pass_writes_it():
    assert scheduled_pending.GATEWAY_REFUSAL == sending.GATEWAY_REFUSAL


# ── The time it says, against the real pass ──────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("build", list(WAITS.values()), ids=list(WAITS))
def test_a_wait_ends_at_the_time_it_says_and_not_a_moment_before(build, issuer, gateway_answers, monkeypatch):
    build(gateway_answers)
    at = first()
    gateway_answers.set(answering())

    assert at is not None and at > timezone.now()
    assert not acts_at(at - MOMENT, gateway_answers, monkeypatch)
    assert acts_at(at, gateway_answers, monkeypatch)


@pytest.mark.parametrize("build", list(AT_ONCE.values()), ids=list(AT_ONCE))
def test_what_needs_no_wait_is_due_at_once(build, issuer, gateway_answers, monkeypatch):
    build(gateway_answers)
    at = first()
    gateway_answers.set(answering())

    assert at is not None and at <= timezone.now()
    assert acts_at(at, gateway_answers, monkeypatch)


@pytest.mark.parametrize("build", list(NOTHING.values()), ids=list(NOTHING))
def test_what_no_pass_acts_on_says_no_time(build, issuer, gateway_answers, monkeypatch):
    build(gateway_answers)
    gateway_answers.set(answering())

    assert first() is None
    assert not acts_at(timezone.now(), gateway_answers, monkeypatch)
    assert not acts_at(timezone.now() + dt.timedelta(hours=2), gateway_answers, monkeypatch)


# ── Which time ────────────────────────────────────────────────────────────────────────────────────────────────────────


def test_a_record_just_sealed_is_due_from_its_sealing(issuer):
    record = sealed()

    assert first() == record.next_attempt_at == record.created_at


def test_a_failed_send_comes_back_after_its_wait(issuer, gateway_answers):
    record = sealed()
    after(gateway_answers, UNREACHABLE)
    record.refresh_from_db()

    assert first() == record.next_attempt_at == record.transmitted_at + backoff(1)


def test_a_record_sealed_behind_a_retry_brings_it_forward(issuer, gateway_answers):
    retry = sealed()
    after(gateway_answers, UNREACHABLE)
    behind = sealed()
    retry.refresh_from_db()

    assert behind.next_attempt_at < retry.next_attempt_at
    assert first() == behind.next_attempt_at


def test_the_aeats_wait_holds_the_records_sealed_during_it(issuer, gateway_answers):
    inside_the_aeats_wait(gateway_answers)

    assert first() == SendControl.objects.get().next_send_at


def test_a_record_sealed_behind_a_refusal_is_told_its_wait_at_once(issuer, gateway_answers):
    refused(gateway_answers)
    behind = sealed()

    assert first() == behind.created_at
    queue_pass()
    assert Record.objects.get(pk=behind.pk).wait_reason == sending.GATEWAY_REFUSAL
    assert first() is None


def test_a_persons_retry_of_a_refusal_puts_it_out_at_once(issuer, gateway_answers):
    refused(gateway_answers)
    record = Record.objects.get()

    run("verifactu.contingency.retry", {"record_id": str(record.id)})

    assert first() == Record.objects.get().next_attempt_at <= timezone.now()


def test_the_first_chain_due_says_the_time(issuer):
    soon, later = timezone.now() + dt.timedelta(minutes=3), timezone.now() + dt.timedelta(minutes=8)
    testing = record(Record.Status.PENDING, timezone.now(), Environment.TESTING)
    production = record(Record.Status.SENT, timezone.now(), Environment.PRODUCTION)
    Record.objects.filter(pk=testing.pk).update(next_attempt_at=later, wait_reason="unreachable")
    Record.objects.filter(pk=production.pk).update(next_attempt_at=soon, wait_reason="unknown")

    assert first() == soon


# ── The task's row ────────────────────────────────────────────────────────────────────────────────────────────────────


@pytest.fixture
def worker(monkeypatch):
    # Inside the test's transaction a released connection could not be opened again.
    monkeypatch.setattr(scheduler, "close_old_connections", lambda: None)


def visit(minute: dt.datetime) -> list[str]:
    """What the worker's visit to the business does for the task at ``minute``: its run, what that leaves for after its
    COMMIT, and its next time worked out again."""
    with after_commit():
        ran = scheduler.run_due(minute, scope=A, active=VERIFACTU)
    scheduler.refresh(minute, scope=A, active=VERIFACTU)
    return ran


def test_with_nothing_to_send_the_task_keeps_no_time(issuer):
    now = timezone.now()
    scheduler.sync(now)

    scheduler.refresh(now, scope=A, active=VERIFACTU)

    assert next_run() is None


def test_a_retry_brings_the_task_at_the_first_minute_of_its_time(issuer, gateway_answers):
    unreachable(gateway_answers)
    now = timezone.now()
    scheduler.sync(now)

    scheduler.refresh(now, scope=A, active=VERIFACTU)

    assert next_run() == scheduler.next_after(EVERY_MINUTE, Record.objects.get().next_attempt_at - MOMENT)


# What keeps a chain from leaving whatever its time (the server, the route, the record itself) kept the task every
# minute before, and still does: whatever clears it, the next minute sends.


@pytest.mark.usefixtures("worker")
def test_a_server_without_the_gateway_keeps_the_task_every_minute(issuer, gateway_answers, settings):
    gateway_answers.set(answering())
    sealed()
    settings.VERIFACTU_GATEWAY_URL = ""
    minute = scheduler.next_after(EVERY_MINUTE, timezone.now())
    scheduler.sync(minute - dt.timedelta(minutes=1))

    assert visit(minute) == [f"verifactu.{TASK}"]
    assert next_run() == minute + dt.timedelta(minutes=1)
    assert visit(minute + dt.timedelta(minutes=1)) == [f"verifactu.{TASK}"]
    assert next_run() == minute + dt.timedelta(minutes=2)
    assert gateway_answers.calls == []
    assert Record.objects.get().status == Record.Status.PENDING


@pytest.mark.usefixtures("worker")
def test_a_production_chain_this_server_cannot_file_keeps_the_task_every_minute_and_the_testing_one_goes(
    issuer, gateway_answers
):
    gateway_answers.set(answering())
    production = sealed()
    Record.objects.filter(pk=production.pk).update(environment=Environment.PRODUCTION)
    testing = sealed()
    minute = scheduler.next_after(EVERY_MINUTE, timezone.now())
    scheduler.sync(minute - dt.timedelta(minutes=1))

    assert visit(minute) == [f"verifactu.{TASK}"]

    assert Record.objects.get(pk=testing.pk).status == Record.Status.ACCEPTED
    waiting = Record.objects.get(pk=production.pk)
    assert (waiting.status, bool(waiting.wait_reason)) == (Record.Status.PENDING, True)
    assert next_run() == minute + dt.timedelta(minutes=1)
    assert visit(minute + dt.timedelta(minutes=1)) == [f"verifactu.{TASK}"]
    assert next_run() == minute + dt.timedelta(minutes=2)
    assert [payload["environment"] for _, payload in gateway_answers.calls] == ["testing"]


@pytest.mark.usefixtures("worker")
def test_an_envelope_the_schema_refuses_keeps_the_task_every_minute(issuer, gateway_answers, monkeypatch):
    def refuse(document):
        raise xsd.SchemaError("Element 'sum1:Huella': the value has a length of '0'.")

    gateway_answers.set(answering())
    sealed()
    monkeypatch.setattr(xsd, "validate", refuse)
    minute = scheduler.next_after(EVERY_MINUTE, timezone.now())
    scheduler.sync(minute - dt.timedelta(minutes=1))

    assert visit(minute) == [f"verifactu.{TASK}"]
    assert Record.objects.get().wait_reason == "xml_invalid"
    assert next_run() == minute + dt.timedelta(minutes=1)
    assert visit(minute + dt.timedelta(minutes=1)) == [f"verifactu.{TASK}"]
    assert next_run() == minute + dt.timedelta(minutes=2)
    assert gateway_answers.calls == []
