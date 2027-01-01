"""The worker's CloudWatch metrics.

Once a minute, in a thread of its own (the worker's tick never waits for it), one worker of the platform measures and
publishes:

- ``ERPlora/Hubs``: ``HubsRequestedAgeSeconds`` (since when the oldest hub still being prepared waits),
  ``HubsFailed`` (how many failed) and ``DemosDropPending`` (since when the oldest demo that ended waits to be
  dropped), read from control's registry in one query (``control.queries.registry_health``), and
  ``AppsActivationStuck``, the apps of every ready business stuck turning on;
- ``ERPlora/Fiscal``: ``OldestPendingAgeSeconds``, since when the oldest production record of every business served
  waits to reach the tax authority.

The businesses' figures are those their last visit read (``base.visit_readings``), all read from the cache at once: the
pass never enters a business's database (``test_metrics_from_visits.py``). The ages are counted when the pass publishes;
a business without a reading keeps its last one, and without one it is never «nothing waits». There is no shared
database: a business still without its own is never read.

Every value carries the ``Environment`` dimension (prod, pre). A measure that fails is logged and missing from that
pass (its alarm treats missing data as breaching); CloudWatch refusing a namespace is logged and never stops the
worker. ``METRICS_ENABLED`` off (pre, local, the tests): nothing runs, said once. The DB tests use the real registry and
the session's two hubs; the readings are put in the suite's cache as a visit leaves them; CloudWatch is botocore's
``Stubber`` on a real client, or a fake that records calls.
"""

import datetime as dt
import logging

import boto3
import pytest
from botocore.exceptions import ClientError, EndpointConnectionError
from botocore.stub import Stubber
from django.utils import timezone

from base import metrics, visit_readings
from base.metrics import FISCAL_NAMESPACE, HUBS_NAMESPACE, AgentBacklog, Emitter, FiscalBacklog, Metric, StuckActivations
from base.tenancy.context import use_control
from base.tenancy.tests import hubs
from base.tests.test_visit_readings import Down
from base.visit_readings import Reading
from control.models.hubs import Hub

NOW = dt.datetime(2026, 11, 1, 10, 0, tzinfo=dt.UTC)
MINUTE = dt.timedelta(minutes=1)
DIMENSIONS = [{"Name": "Environment", "Value": "prod"}]


def by_name(found: list[Metric]) -> dict[str, Metric]:
    return {metric.name: metric for metric in found}


# ── The registry's measures ─────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.django_db
def test_with_every_hub_ready_the_registry_measures_zero():
    assert metrics.registry_metrics(timezone.now()) == [
        Metric(HUBS_NAMESPACE, "HubsRequestedAgeSeconds", 0.0, "Seconds"),
        Metric(HUBS_NAMESPACE, "HubsFailed", 0.0, "Count"),
        Metric(HUBS_NAMESPACE, "DemosDropPending", 0.0, "Seconds"),
    ]


@pytest.mark.django_db
def test_the_registry_measures_the_stuck_sign_up_the_failed_hubs_and_the_demo_left_to_drop():
    now = timezone.now()
    with use_control():
        stuck = Hub.objects.create(slug="acme", status=Hub.Status.CREATING)
        # Its last step began 11 minutes ago (``updated_at``: control.queries.registry_health).
        last_step = now - dt.timedelta(minutes=11)
        Hub.objects.filter(pk=stuck.pk).update(created_at=now - dt.timedelta(hours=1), updated_at=last_step)
        Hub.objects.create(slug="broken", status=Hub.Status.FAILED)
        Hub.objects.create(
            slug="demo-x", status=Hub.Status.EXPIRED, is_demo=True, expires_at=now - dt.timedelta(minutes=40)
        )

    found = by_name(metrics.registry_metrics(now))

    assert found["HubsRequestedAgeSeconds"].value == pytest.approx(660.0, abs=1)
    assert found["HubsFailed"].value == 1.0
    assert found["DemosDropPending"].value == pytest.approx(2400.0, abs=1)


def test_an_age_is_never_negative_nor_measured_when_nothing_waits():
    assert metrics.seconds_since(None, NOW) == 0.0
    assert metrics.seconds_since(NOW - dt.timedelta(seconds=90), NOW) == 90.0
    # A clock a little behind the database's: a wait just begun, never a negative age.
    assert metrics.seconds_since(NOW + dt.timedelta(seconds=2), NOW) == 0.0


# ── The fiscal backlog ──────────────────────────────────────────────────────────────────────────────────────────────

hub_db = pytest.mark.django_db(transaction=True, databases=hubs.HUB_DATABASES)


def visited(hub, *, fiscal_since=None, failed_apps=0, creating_since=()) -> None:
    """What a visit to ``hub`` read there and left for the metrics."""
    visit_readings.keep(str(hub.pk), Reading(fiscal_since, failed_apps, tuple(creating_since)))


def oldest_age(found: list[Metric]) -> float:
    (metric,) = found
    assert (metric.namespace, metric.name, metric.unit) == (FISCAL_NAMESPACE, "OldestPendingAgeSeconds", "Seconds")
    return metric.value


@hub_db
def test_with_no_record_to_send_anywhere_the_backlog_is_zero(hub_a, hub_b):
    visited(hub_a)
    visited(hub_b)

    assert oldest_age(FiscalBacklog()(timezone.now())) == 0.0


@hub_db
def test_a_business_still_without_its_own_database_is_never_read(hub_a, hub_b, caplog):
    """There is no shared database to read: a business still without its own answers 503 and keeps no records
    anywhere the worker reads; were it looked up, it would never have a reading and would page."""
    now = timezone.now()
    with use_control():
        Hub.objects.create(slug="not-cut-yet", status=Hub.Status.READY)
    visited(hub_a)
    visited(hub_b)
    backlog = FiscalBacklog()

    backlog(now)
    later = backlog(now + 20 * MINUTE)

    assert oldest_age(later) == 0.0
    assert "not-cut-yet" not in caplog.text


@hub_db
def test_the_oldest_record_of_every_business_is_measured(hub_a, hub_b):
    now = timezone.now()
    visited(hub_a, fiscal_since=now - 6 * MINUTE)
    visited(hub_b, fiscal_since=now - 25 * MINUTE)

    assert oldest_age(FiscalBacklog()(now)) == pytest.approx(1500.0, abs=1)


@hub_db
def test_the_age_is_counted_when_published_never_when_the_visit_read_it(hub_a, hub_b):
    """A business with a record waiting is visited every minute; one read an hour ago still says since when."""
    now = timezone.now()
    visited(hub_a, fiscal_since=now - 6 * MINUTE)
    visited(hub_b)

    assert oldest_age(FiscalBacklog()(now + 10 * MINUTE)) == pytest.approx(960.0, abs=1)


@hub_db
def test_a_hub_still_being_prepared_is_never_counted(hub_a, hub_b):
    now = timezone.now()
    visited(hub_a, fiscal_since=now - 30 * MINUTE)
    visited(hub_b)
    Hub.objects.filter(pk=hub_a.pk).update(status=Hub.Status.MIGRATING)

    assert oldest_age(FiscalBacklog()(now)) == 0.0


@hub_db
def test_a_hub_no_longer_served_is_forgotten(hub_a, hub_b):
    now = timezone.now()
    visited(hub_a)
    visited(hub_b, fiscal_since=now - 50 * MINUTE)
    backlog = FiscalBacklog()
    assert oldest_age(backlog(now)) == pytest.approx(3000.0, abs=1)

    Hub.objects.filter(pk=hub_b.pk).update(status=Hub.Status.PURGED)

    assert oldest_age(backlog(now)) == 0.0


@hub_db
def test_a_business_without_a_reading_keeps_its_last_one_and_is_named(hub_a, hub_b, caplog):
    now = timezone.now()
    visited(hub_a, fiscal_since=now - 20 * MINUTE)
    visited(hub_b)
    backlog = FiscalBacklog()
    assert oldest_age(backlog(now)) == pytest.approx(1200.0, abs=1)
    visit_readings.forget(str(hub_a.pk))  # its last visit failed, or its reading ran out

    with caplog.at_level(logging.WARNING, logger="base.metrics"):
        assert oldest_age(backlog(now + MINUTE)) == pytest.approx(1260.0, abs=1)

    said = f"worker: no reading of the hubs {hub_a.slug} from their visits; their fiscal backlog counts as unread."
    assert [(entry.levelname, entry.getMessage()) for entry in caplog.records] == [("WARNING", said)]


@hub_db
def test_a_business_never_read_waits_since_its_first_miss_and_pages_once_that_ages(hub_a, hub_b):
    """A worker just started on an empty cache: nothing read yet is no «nothing to send». It waits since the first pass
    that missed it, so the alarm pages once that is older than 5 minutes; read at last, the real reading replaces it."""
    now = timezone.now()
    visited(hub_b)
    backlog = FiscalBacklog()

    first = oldest_age(backlog(now))
    later = oldest_age(backlog(now + 6 * MINUTE))
    visited(hub_a, fiscal_since=now - 20 * MINUTE)
    read = oldest_age(backlog(now + 7 * MINUTE))

    assert (first, later) == (0.0, pytest.approx(360.0, abs=1))
    assert read == pytest.approx(1620.0, abs=2)


@hub_db
def test_a_business_last_read_with_nothing_to_send_that_goes_unread_waits_since_its_first_miss(hub_a, hub_b):
    now = timezone.now()
    visited(hub_a)
    visited(hub_b)
    backlog = FiscalBacklog()
    assert oldest_age(backlog(now)) == 0.0
    visit_readings.forget(str(hub_a.pk))

    assert oldest_age(backlog(now + MINUTE)) == 0.0
    # Still unread 7 minutes later: it waits since the first miss, never since the last one.
    assert oldest_age(backlog(now + 8 * MINUTE)) == pytest.approx(420.0, abs=1)


@hub_db
def test_a_cache_that_does_not_answer_leaves_every_business_unread(hub_a, hub_b, monkeypatch, caplog):
    now = timezone.now()
    visited(hub_a)
    visited(hub_b)
    backlog = FiscalBacklog()
    assert oldest_age(backlog(now)) == 0.0
    monkeypatch.setattr(visit_readings, "cache", Down())

    with caplog.at_level(logging.ERROR, logger="base.visit_readings"):
        assert oldest_age(backlog(now + MINUTE)) == 0.0
        assert oldest_age(backlog(now + 8 * MINUTE)) == pytest.approx(420.0, abs=1)

    assert [entry.levelname for entry in caplog.records if entry.name == "base.visit_readings"] == ["ERROR"] * 2


@hub_db
def test_a_registry_that_cannot_be_read_leaves_the_measure_out(hub_a, hub_b, monkeypatch):
    """Without the list of the businesses to read, a reading of none would say nothing waits and hide them all."""
    from base.services import provisioning

    def broken(now):
        raise RuntimeError("database gone")

    monkeypatch.setattr(provisioning, "hubs_to_serve", broken)

    with pytest.raises(RuntimeError):
        FiscalBacklog()(timezone.now())


# ── The apps stuck turning on ───────────────────────────────────────────────────────────────────────────────────────


def stuck_count(found: list[Metric]) -> float:
    (metric,) = found
    assert (metric.namespace, metric.name, metric.unit) == (HUBS_NAMESPACE, "AppsActivationStuck", "Count")
    return metric.value


@hub_db
def test_with_no_app_turning_on_the_count_is_zero(hub_a, hub_b):
    visited(hub_a)
    visited(hub_b)

    assert stuck_count(StuckActivations()(timezone.now())) == 0.0


@hub_db
def test_the_apps_stuck_in_every_business_add_up_when_the_pass_publishes(hub_a, hub_b):
    """``failed``: an error the business already sees, counted at once. ``creating`` for over 10 minutes when the pass
    publishes: also one that was within its time when its business was visited."""
    now = timezone.now()
    visited(hub_a, failed_apps=1, creating_since=[now - 9 * MINUTE])
    visited(hub_b, creating_since=[now - 30 * MINUTE])
    counted = StuckActivations()

    assert stuck_count(counted(now)) == 2.0
    assert stuck_count(counted(now + 2 * MINUTE)) == 3.0


@hub_db
def test_a_business_that_left_is_never_counted(hub_a, hub_b):
    """A business that left keeps its database while its records still go to the tax authority (``hubs_to_serve``),
    but nobody waits there for an app."""
    visited(hub_a)
    visited(hub_b, failed_apps=1)
    Hub.objects.filter(pk=hub_b.pk).update(status=Hub.Status.CANCELLED)

    assert stuck_count(StuckActivations()(timezone.now())) == 0.0


@hub_db
def test_a_business_without_a_reading_keeps_its_last_count(hub_a, hub_b):
    now = timezone.now()
    visited(hub_a, failed_apps=1)
    visited(hub_b)
    counted = StuckActivations()
    assert stuck_count(counted(now)) == 1.0
    visit_readings.forget(str(hub_a.pk))

    assert stuck_count(counted(now)) == 1.0


@hub_db
def test_a_business_never_read_counts_nothing(hub_a, hub_b):
    """Unlike the fiscal backlog, a business without a reading is no stuck app: that alarm already pages for it."""
    assert stuck_count(StuckActivations()(timezone.now())) == 0.0


# ── Publishing ──────────────────────────────────────────────────────────────────────────────────────────────────────


class FakeCloudWatch:
    """Records each ``put_metric_data``; raises the failures it is given, one per call."""

    def __init__(self) -> None:
        self.calls: list[dict] = []
        self.failures: list[Exception] = []

    def put_metric_data(self, **call) -> dict:
        self.calls.append(call)
        if self.failures:
            raise self.failures.pop(0)
        return {}


def denied(operation: str = "PutMetricData") -> ClientError:
    return ClientError({"Error": {"Code": "AccessDenied", "Message": "not authorized"}}, operation)


def hubs_measure(now):
    return [
        Metric(HUBS_NAMESPACE, "HubsFailed", 2.0, "Count"),
        Metric(HUBS_NAMESPACE, "HubsRequestedAgeSeconds", 61.5, "Seconds"),
    ]


def fiscal_measure(now):
    return [Metric(FISCAL_NAMESPACE, "OldestPendingAgeSeconds", 30.0, "Seconds")]


@pytest.fixture(autouse=True)
def prod(settings):
    settings.ERPLORA_ENVIRONMENT = "prod"
    settings.METRICS_ENABLED = True


@pytest.fixture
def released(monkeypatch) -> list[str]:
    """Each release of the thread's connections (``close_old_connections``)."""
    done: list[str] = []
    monkeypatch.setattr(metrics, "close_old_connections", lambda: done.append("closed"))
    return done


def datum(name: str, value: float, unit: str) -> dict:
    """One value as ``PutMetricData`` takes it, at NOW, with prod's dimension."""
    return {"MetricName": name, "Dimensions": DIMENSIONS, "Timestamp": NOW, "Value": value, "Unit": unit}


def test_each_namespace_goes_in_one_call_with_the_environment_dimension(released):
    client = boto3.client("cloudwatch", region_name="eu-west-1", aws_access_key_id="k", aws_secret_access_key="s")
    with Stubber(client) as stub:
        stub.add_response(
            "put_metric_data",
            {},
            {
                "Namespace": "ERPlora/Hubs",
                "MetricData": [
                    datum("HubsFailed", 2.0, "Count"),
                    datum("HubsRequestedAgeSeconds", 61.5, "Seconds"),
                ],
            },
        )
        stub.add_response(
            "put_metric_data",
            {},
            {
                "Namespace": "ERPlora/Fiscal",
                "MetricData": [
                    datum("OldestPendingAgeSeconds", 30.0, "Seconds")
                ],
            },
        )

        published = Emitter(collectors=[hubs_measure, fiscal_measure], client=client).publish(NOW)

        stub.assert_no_pending_responses()
    assert published == 3


def test_the_environment_dimension_is_the_deployments(settings, released):
    settings.ERPLORA_ENVIRONMENT = "pre"
    client = FakeCloudWatch()

    Emitter(collectors=[fiscal_measure], client=client).publish(NOW)

    assert client.calls[0]["MetricData"][0]["Dimensions"] == [{"Name": "Environment", "Value": "pre"}]


def test_a_measure_that_fails_is_logged_and_the_others_are_published(caplog, released):
    def broken(now):
        raise RuntimeError("control is down")

    client = FakeCloudWatch()
    with caplog.at_level(logging.ERROR, logger="base.metrics"):
        published = Emitter(collectors=[broken, fiscal_measure], client=client).publish(NOW)

    assert published == 1
    assert [call["Namespace"] for call in client.calls] == ["ERPlora/Fiscal"]
    assert "worker: the measure broken failed; its metrics are missing from this pass." in caplog.messages


@pytest.mark.parametrize(
    "failure", [denied(), EndpointConnectionError(endpoint_url="https://monitoring")], ids=["denied", "unreachable"]
)
def test_cloudwatch_refusing_a_namespace_is_logged_and_the_next_one_is_still_sent(caplog, released, failure):
    client = FakeCloudWatch()
    client.failures = [failure]

    with caplog.at_level(logging.ERROR, logger="base.metrics"):
        published = Emitter(collectors=[hubs_measure, fiscal_measure], client=client).publish(NOW)

    assert [call["Namespace"] for call in client.calls] == ["ERPlora/Hubs", "ERPlora/Fiscal"]
    assert published == 1
    said = "worker: CloudWatch did not take the ERPlora/Hubs metrics; the next pass sends them again."
    assert said in caplog.messages


def test_the_threads_connections_are_released_after_each_measure(released):
    Emitter(collectors=[hubs_measure, fiscal_measure], client=FakeCloudWatch()).publish(NOW)

    assert released == ["closed", "closed"]


def test_the_cloudwatch_client_is_the_tasks_region_with_short_timeouts(monkeypatch):
    monkeypatch.setenv("AWS_REGION", "eu-south-2")
    client = metrics.cloudwatch_client()
    assert client.meta.region_name == "eu-south-2"
    assert (client.meta.config.connect_timeout, client.meta.config.read_timeout) == (5, 10)

    monkeypatch.delenv("AWS_REGION")
    assert metrics.cloudwatch_client().meta.region_name == "eu-west-1"


def test_the_measures_are_the_registrys_the_fiscal_backlog_the_stuck_apps_and_the_agents_turns():
    collectors = metrics.default_collectors()

    assert collectors[0] is metrics.registry_metrics
    assert isinstance(collectors[1], FiscalBacklog)
    assert isinstance(collectors[2], StuckActivations)
    assert isinstance(collectors[3], AgentBacklog)
    assert len(collectors) == 4


# ── When a pass starts ──────────────────────────────────────────────────────────────────────────────────────────


class FakeRunner:
    """Stands in for the worker's ``Background("metrics")``: records each piece it is given, runs none of them, and
    says it is busy when told."""

    def __init__(self) -> None:
        self.pieces: list = []
        self.busy = False

    def start(self, piece) -> bool:
        if self.busy:
            return False
        self.pieces.append(piece)
        return True


def test_on_a_pass_starts_at_once_then_once_a_minute_of_the_workers_clock(released):
    client = FakeCloudWatch()
    emitter = Emitter(collectors=[fiscal_measure], client=client)
    runner = FakeRunner()

    started = [emitter.start_due(NOW + dt.timedelta(seconds=second), runner) for second in (0, 5, 55, 60, 65, 125)]

    assert started == [True, False, False, True, False, True]
    for piece in runner.pieces:
        piece()
    assert [call["MetricData"][0]["Timestamp"] for call in client.calls] == [
        NOW,
        NOW + dt.timedelta(seconds=60),
        NOW + dt.timedelta(seconds=125),
    ]


def test_a_pass_still_running_is_not_started_again_and_the_next_tick_tries(released):
    emitter = Emitter(collectors=[fiscal_measure], client=FakeCloudWatch())
    runner = FakeRunner()
    assert emitter.start_due(NOW, runner) is True

    runner.busy = True
    assert emitter.start_due(NOW + dt.timedelta(seconds=60), runner) is False
    runner.busy = False

    assert emitter.start_due(NOW + dt.timedelta(seconds=65), runner) is True
    assert len(runner.pieces) == 2


def test_only_the_worker_that_holds_the_lease_starts_a_pass_and_it_renews_it_on_every_tick(released):
    asked: list[bool] = []
    holds = [True, True, True, False, False, True]

    def leads() -> bool:
        asked.append(holds[len(asked)])
        return asked[-1]

    emitter = Emitter(collectors=[fiscal_measure], client=FakeCloudWatch(), leads=leads)
    runner = FakeRunner()

    started = [emitter.start_due(NOW + dt.timedelta(seconds=second), runner) for second in (0, 5, 55, 60, 65, 70)]

    # Asked on every tick, also those of no pass: holding the lease is renewing it. Lost at 60 s, held again at 70.
    assert len(asked) == 6
    assert started == [True, False, False, False, False, True]


def test_off_no_pass_ever_starts_and_it_is_said_once(settings, caplog, monkeypatch):
    settings.METRICS_ENABLED = False
    monkeypatch.setattr(metrics, "default_collectors", lambda: pytest.fail("no measure is even built while off"))
    runner = FakeRunner()

    with caplog.at_level(logging.INFO, logger="base.metrics"):
        emitter = metrics.emitter(lambda: pytest.fail("no lease is even asked for while off"))
        started = [emitter.start_due(NOW + dt.timedelta(minutes=minute), runner) for minute in range(3)]

    assert started == [False, False, False]
    assert runner.pieces == []
    assert caplog.messages == ["worker: CloudWatch metrics are off (METRICS_ENABLED): nothing is published."]


def test_on_the_worker_gets_the_default_measures_and_its_lease(monkeypatch):
    def leads() -> bool:
        return True

    monkeypatch.setattr(metrics, "default_collectors", lambda: ["registry", "fiscal"])

    emitter = metrics.emitter(leads)

    assert (emitter.enabled, emitter.collectors, emitter.leads) == (True, ["registry", "fiscal"], leads)
