"""The worker's metrics come from what its visits read, never from a business's database (``base.metrics``).

Each visit leaves in the cache what the metrics need of its business (``base.visit_readings``), so a metrics pass reads
control's registry and the cache and enters no business's database: a business at rest is entered by its visits only.
What appears in a business at rest reaches the metrics with the visit its notice brings; a visit that fails leaves its
business unread, never with nothing waiting. With several workers one publishes at a time (a lease beside the list of
visits, ``base.visit_index``) and another takes over when it stops. Real databases and LISTEN; CloudWatch is a fake that
records its calls; no task runs in the visits (VeriFactu's queue would reach for the AEAT).
"""

import datetime as dt
import logging
from types import SimpleNamespace

import pytest
from django.utils import timezone

from apps.verifactu.models.records import Record
from apps.verifactu.tests.test_fiscal_backlog import record
from base import activation, agent_waits, hub_visits, metrics, scheduler, visit_readings
from base.hub_visits import HubVisits
from base.metrics import FISCAL_NAMESPACE, HUBS_NAMESPACE, Emitter, FiscalBacklog, Metric
from base.tenancy.context import current, use_hub
from base.tenancy.tests import hubs
from base.tests.test_hub_visits import create_an_item, fresh, no_task_due_until_tomorrow, serve_until, transactions
from base.tests.test_hub_visits_rest import HOUR, MINUTE, START, TICK, connections_made, hub_aliases, on_valkey
from base.tests.test_metrics import FakeCloudWatch, FakeRunner, oldest_age
from base.tests.test_visit_readings import waiting
from base.tests.valkey_double import FakeValkey

hub_db = pytest.mark.django_db(transaction=True, databases=hubs.HUB_DATABASES)
MOMENT = dt.timedelta(microseconds=1)


@pytest.fixture(autouse=True)
def no_task_runs(monkeypatch):
    monkeypatch.setattr(scheduler, "_execute", lambda name, scope=None: None)


@pytest.fixture
def cloudwatch(settings, monkeypatch) -> FakeCloudWatch:
    """Metrics on in prod; CloudWatch a fake."""
    settings.ERPLORA_ENVIRONMENT, settings.METRICS_ENABLED = "prod", True
    client = FakeCloudWatch()
    monkeypatch.setattr(metrics, "cloudwatch_client", lambda: client)
    return client


def at_rest(start, *businesses) -> None:
    for hub in businesses:
        no_task_due_until_tomorrow(hub, start)


def untouched(made: list[str], counted) -> bool:
    """No business's database was connected to, nor sent a statement or a transaction."""
    return not hub_aliases(made) and counted[hubs.HUB_A_ALIAS] == counted[hubs.HUB_B_ALIAS] == 0


def fiscal_since(hub):
    reading = visit_readings.kept([str(hub.pk)]).get(str(hub.pk))
    return None if reading is None else reading.fiscal_since


@hub_db
def test_a_metrics_pass_publishes_what_the_visits_read_and_enters_no_business(hub_a, hub_b, worker_visits, cloudwatch):
    """The same figures the pass read in each business's database before: the oldest record still to send of every
    business, and the apps stuck turning on (one making its tables for 11 minutes, one failed)."""
    start = timezone.now()
    with use_hub(hub_a):
        record(Record.Status.PENDING, start - 25 * MINUTE)
    with use_hub(hub_b):
        record(Record.Status.PENDING, start - 6 * MINUTE)
    waiting(hub_a, "website", activation.CREATING, start - 11 * MINUTE)
    waiting(hub_b, "printing", activation.FAILED, start - MINUTE)
    at_rest(start, hub_a, hub_b)
    worker_visits.serve(start)

    with connections_made() as made, transactions() as counted:
        sent = metrics.emitter(lambda: True).publish(start + MINUTE)

    figures = {datum["MetricName"]: datum["Value"] for call in cloudwatch.calls for datum in call["MetricData"]}
    assert sent == 6
    assert figures["OldestPendingAgeSeconds"] == pytest.approx(26 * 60, abs=1)
    assert figures["AppsActivationStuck"] == 2.0
    assert untouched(made, counted)


@hub_db
def test_the_oldest_turn_of_the_agent_that_waits_is_published_until_a_worker_begins_it(
    hub_a, hub_b, worker_visits, cloudwatch, monkeypatch
):
    """What two businesses wait for, read at each visit; one that waits is visited again within seconds, so its age stops
    as soon as its turn begins."""
    start = timezone.now()
    waits = {hub_a.slug: start - 3 * MINUTE, hub_b.slug: start - MINUTE}
    monkeypatch.setattr(agent_waits, "since", lambda apps_on: waits[current().hub.slug])
    handed = []
    monkeypatch.setattr(agent_waits, "hand_out", lambda scope, apps_on: handed.append(scope.key))
    at_rest(start, hub_a, hub_b)

    def published(now) -> float:
        cloudwatch.calls.clear()
        metrics.emitter(lambda: True).publish(now)
        data = [datum for call in cloudwatch.calls if call["Namespace"] == HUBS_NAMESPACE for datum in call["MetricData"]]
        [datum] = [datum for datum in data if datum["MetricName"] == "AgentOldestPendingAgeSeconds"]
        assert datum["Unit"] == "Seconds" and datum["Dimensions"] == [{"Name": "Environment", "Value": "prod"}]
        return datum["Value"]

    worker_visits.serve(start)
    assert published(start) == pytest.approx(180, abs=1) and sorted(handed) == sorted(waits)

    waits.update(dict.fromkeys(waits))
    worker_visits.serve(start + agent_waits.AGAIN)
    assert published(start + MINUTE) == 0.0


@hub_db
def test_a_record_that_appears_in_a_business_at_rest_reaches_the_metric_with_the_visit_its_notice_brings(
    hub_a, hub_b, worker_visits
):
    at_rest(START, hub_a, hub_b)
    worker_visits.serve(START)  # nothing waits in either: both put back for an hour
    backlog = FiscalBacklog()
    assert oldest_age(backlog(START + MINUTE)) == 0.0

    with use_hub(fresh(hub_a)):
        record(Record.Status.PENDING, START + 2 * MINUTE)
    create_an_item(hub_a)  # the notice of the operation that issued it
    assert serve_until(worker_visits, START + 2 * MINUTE, lambda: fiscal_since(hub_a) is not None)

    with connections_made() as made, transactions() as counted:
        age = oldest_age(backlog(START + 5 * MINUTE))

    assert age == 180.0
    assert untouched(made, counted)


@hub_db
def test_a_record_still_to_send_brings_the_queue_at_its_minute_and_the_visit_that_sends_it_clears_the_metric(
    hub_a, hub_b, worker_visits, monkeypatch
):
    """VeriFactu's queue runs on demand: a record still to send keeps its task coming at the first minute of its time,
    and the visit that sends it reads the queue empty, so the metric never keeps a record already in the AEAT."""
    start = timezone.now()
    with use_hub(fresh(hub_a)):
        waits = record(Record.Status.PENDING, start)
    at_rest(start, hub_b)
    worker_visits.serve(start)
    assert fiscal_since(hub_a) == start
    minute = scheduler.next_after("* * * * *", waits.next_attempt_at - MOMENT)

    def the_aeat_accepts_it(name, scope=None):
        if name == "verifactu.contingency.process":
            Record.objects.filter(pk=waits.pk).update(status=Record.Status.ACCEPTED)

    monkeypatch.setattr(scheduler, "_execute", the_aeat_accepts_it)
    worker_visits.serve(minute - TICK)
    assert fiscal_since(hub_a) == start

    worker_visits.serve(minute)

    assert fiscal_since(hub_a) is None
    with use_hub(fresh(hub_a)):
        assert Record.objects.get(pk=waits.pk).status == Record.Status.ACCEPTED


@hub_db
def test_a_visit_that_fails_leaves_its_business_unread_never_with_nothing_waiting(
    hub_a, hub_b, worker_visits, monkeypatch
):
    at_rest(START, hub_a, hub_b)
    worker_visits.serve(START)
    keys = [str(hub_a.pk), str(hub_b.pk)]
    assert set(visit_readings.kept(keys)) == set(keys)
    backlog = FiscalBacklog()
    assert oldest_age(backlog(START)) == 0.0

    def gone(now):
        raise RuntimeError("the database went away")

    monkeypatch.setattr(hub_visits.relay, "take", gone)
    worker_visits.serve(START + HOUR)  # both at their check, and both fail

    assert visit_readings.kept(keys) == {}
    assert oldest_age(backlog(START + HOUR)) == 0.0
    assert oldest_age(backlog(START + HOUR + 6 * MINUTE)) == 360.0


@hub_db
def test_a_reading_that_fails_is_logged_and_the_visit_goes_on_leaving_its_business_unread(
    hub_a, hub_b, worker_visits, monkeypatch, caplog
):
    """The metrics never stop a visit: its relay, its tasks and its next time stand, and it is not tried again."""

    def broken(apps_on):
        raise RuntimeError("the fiscal queue could not be read")

    at_rest(START, hub_a, hub_b)
    monkeypatch.setattr(visit_readings, "fiscal_pending_since", broken)
    with caplog.at_level(logging.ERROR, logger="base"):
        worker_visits.serve(START)
    with connections_made() as made:
        worker_visits.serve(START + TICK, look=False)

    assert visit_readings.kept([str(hub_a.pk), str(hub_b.pk)]) == {}
    assert f"worker: the reading of the hub {hub_a.slug} could not be read; the metrics count it unread." in caplog.text
    assert "failed; the next tick tries it again" not in caplog.text
    assert not hub_aliases(made)


def measure(now):
    return [Metric(FISCAL_NAMESPACE, "OldestPendingAgeSeconds", 0.0, "Seconds")]


def test_with_two_workers_one_publishes_and_the_other_takes_over_once_it_stops(settings):
    settings.ERPLORA_ENVIRONMENT = "prod"
    valkey = FakeValkey()
    first, second = (HubVisits(SimpleNamespace(close=lambda: None), index=on_valkey(valkey)) for _ in range(2))
    clients, runners = (FakeCloudWatch(), FakeCloudWatch()), (FakeRunner(), FakeRunner())
    emitters = [
        Emitter(collectors=[measure], client=client, leads=visits.publishes_metrics)
        for visits, client in zip((first, second), clients, strict=True)
    ]

    def tick(now, workers=(0, 1)):
        return [emitters[worker].start_due(now, runners[worker]) for worker in workers]

    assert tick(START) == [True, False]
    assert tick(START + MINUTE) == [True, False]
    first.close()  # it stops, and lets go of its lease
    assert tick(START + MINUTE + TICK, workers=(1,)) == [True]
    for runner in runners:
        for piece in runner.pieces:
            piece()
    second.close()

    assert [len(client.calls) for client in clients] == [2, 1]
