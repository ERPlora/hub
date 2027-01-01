"""The worker's CloudWatch metrics.

Once a minute of its clock, in a thread of its own (the worker's ``Background("metrics")``, ``worker-metrics``: the tick
never waits for it), one worker of the platform measures and publishes with ``PutMetricData``, every value with the
``Environment`` dimension (``ERPLORA_ENVIRONMENT``):

- ``ERPlora/Hubs`` (:func:`registry_metrics`, control's registry in one query): ``HubsRequestedAgeSeconds``, since when
  the oldest hub still being prepared waits (requested, creating, migrating, seeding, or failed and retried);
  ``HubsFailed``, how many failed; ``DemosDropPending``, since when the oldest demo that ended waits to be dropped;
  and (:class:`StuckActivations`) ``AppsActivationStuck``, how many apps of every ready business are stuck turning on
  (making their tables for more than 10 minutes, or failed); and (:class:`AgentBacklog`) ``AgentOldestPendingAgeSeconds``,
  since when the oldest turn of the agent nobody has begun waits: what the worker's autoscaling follows;
- ``ERPlora/Fiscal`` (:class:`FiscalBacklog`): ``OldestPendingAgeSeconds``, since when the oldest production record
  of every business served waits to reach the tax authority.

What it knows of each business is what the business's last visit read there (``base.visit_readings``): the pass reads
control's list of the businesses served and their readings from the cache in one call, and never enters a business's
database. The ages are counted when it publishes, from the moments the visits read. A business without a reading (not
visited yet, its last visit failed, its reading ran out, or the cache does not answer) keeps its last one; without one,
it is never «nothing waits» (:meth:`HubReadings.unread`).

What is measured is the list :func:`default_collectors` gives: one more measure is one more function there, taking the
time and giving its :class:`Metric` s (one more figure of a business is one more field of ``visit_readings.Reading``).
A measure that fails is logged and missing from that pass, so its alarm (``treat_missing_data = "breaching"``, aws
``stacks/prod/alarms.tf``) also speaks for a blind worker; CloudWatch refusing a namespace is logged at ERROR and sent
again the next pass; nothing stops the worker.

Only where ``METRICS_ENABLED`` is on (prod's worker, whose task role may call ``PutMetricData`` on these two
namespaces): pre has no such permission, nor local development or the tests, and there nothing runs (said once). With
several workers, only the one holding the lease to publish does (``base.visit_index``); without Valkey, or while it does
not answer, each one publishes.
"""

import datetime as dt
import logging
import os
from abc import ABC, abstractmethod
from collections.abc import Callable
from dataclasses import dataclass
from functools import partial

from botocore.exceptions import BotoCoreError, ClientError
from django.conf import settings
from django.db import close_old_connections

from base import visit_readings
from base.services import provisioning
from base.tenancy.context import use_control
from base.visit_readings import Reading
from control.models.hubs import Hub
from control.queries import registry_health

logger = logging.getLogger(__name__)

HUBS_NAMESPACE = "ERPlora/Hubs"
FISCAL_NAMESPACE = "ERPlora/Fiscal"
#: How often the worker publishes; the alarms read 5-minute periods.
INTERVAL_SECONDS = 60.0
#: The region when the task does not say it: the platform's.
DEFAULT_REGION = "eu-west-1"


@dataclass(frozen=True)
class Metric:
    """One value to publish: its namespace, its name, the value and its CloudWatch unit (``Seconds``, ``Count``)."""

    namespace: str
    name: str
    value: float
    unit: str


#: A measure: given the time, its metrics.
Collector = Callable[[dt.datetime], list[Metric]]


def seconds_since(moment: dt.datetime | None, now: dt.datetime) -> float:
    """How long ``moment`` is before ``now``, in seconds: 0 when nothing waits, never negative (a clock a little behind
    the database's)."""
    if moment is None:
        return 0.0
    return max(0.0, (now - moment).total_seconds())


def registry_metrics(now: dt.datetime) -> list[Metric]:
    """``ERPlora/Hubs`` from control's registry (``control.queries.registry_health``), on control."""
    with use_control():
        health = registry_health(now)
    return [
        Metric(HUBS_NAMESPACE, "HubsRequestedAgeSeconds", seconds_since(health.oldest_preparing_since, now), "Seconds"),
        Metric(HUBS_NAMESPACE, "HubsFailed", float(health.failed), "Count"),
        Metric(HUBS_NAMESPACE, "DemosDropPending", seconds_since(health.oldest_ended_demo_since, now), "Seconds"),
    ]


class HubReadings(ABC):
    """A measure of every business with its own database the worker serves, from what its last visit read there
    (``base.visit_readings``), never from its database.

    The hubs :meth:`hubs` gives (``base.services.provisioning.hubs_to_serve``: ready, or a business that left whose
    records must still reach the tax authority; never one without its own database: there is no shared one) are looked
    up in the cache at once; each one's last reading is kept until it is read again, and forgotten when it is no longer
    served. A hub without a reading keeps its last one (:meth:`unread` says what it is without one), and the pass names
    them in one warning.
    """

    #: What a hub's reading is, as the log names it.
    what = "reading"

    def __init__(self) -> None:
        self._readings: dict = {}

    def __call__(self, now: dt.datetime) -> list[Metric]:
        with use_control():
            hubs = self.hubs(now)
        served = {hub.pk for hub in hubs}
        for gone in set(self._readings) - served:
            del self._readings[gone]
        found = visit_readings.kept([str(hub.pk) for hub in hubs])
        unread = []
        for hub in hubs:
            reading = found.get(str(hub.pk))
            if reading is None:
                unread.append(hub.slug)
                self.unread(hub, now)
            else:
                self._readings[hub.pk] = self.pick(reading)
        if unread:
            said = "worker: no reading of the hubs %s from their visits; their %s counts as unread."
            logger.warning(said, ", ".join(unread), self.what)
        return self.metrics(list(self._readings.values()), now)

    def hubs(self, now: dt.datetime) -> list:
        """The hubs to measure (on control)."""
        return provisioning.hubs_to_serve(now)

    @abstractmethod
    def pick(self, reading: Reading):
        """What this measure keeps of a hub's reading."""

    @abstractmethod
    def metrics(self, readings: list, now: dt.datetime) -> list[Metric]:
        """The metrics of the last reading of every hub."""

    def unread(self, hub, now: dt.datetime) -> None:
        """A hub without a reading keeps its last one; without one, it has none."""


class FiscalBacklog(HubReadings):
    """``ERPlora/Fiscal`` ``OldestPendingAgeSeconds``: the oldest fiscal record still to send, of every business the
    worker serves. A hub without a reading keeps its last one or, without one that says something waits, waits since
    the first pass that missed it."""

    what = "fiscal backlog"

    def pick(self, reading: Reading) -> dt.datetime | None:
        return reading.fiscal_since

    def metrics(self, readings: list, now: dt.datetime) -> list[Metric]:
        oldest = min((since for since in readings if since is not None), default=None)
        return [Metric(FISCAL_NAMESPACE, "OldestPendingAgeSeconds", seconds_since(oldest, now), "Seconds")]

    def unread(self, hub, now: dt.datetime) -> None:
        """Without a last reading that says something waits (none since the worker started, or nothing waited last
        time), it waits since this first miss: what cannot be read is never «nothing to send», and the alarm pages once
        that is older than its threshold."""
        if self._readings.get(hub.pk) is None:
            self._readings[hub.pk] = now


class ReadyReadings(HubReadings):
    """A measure of the ready businesses only: one that left keeps its database for its fiscal records, and nobody waits
    there for anything else. A business without a reading counts nothing until it has one: the fiscal backlog already
    pages for it."""

    def hubs(self, now: dt.datetime) -> list:
        return [hub for hub in super().hubs(now) if hub.status == Hub.Status.READY]

    def pick(self, reading: Reading) -> Reading:
        return reading


class StuckActivations(ReadyReadings):
    """``ERPlora/Hubs`` ``AppsActivationStuck``: how many apps of every ready business are stuck turning on when the
    pass publishes (``visit_readings.Reading.stuck_apps``); 0 when none is."""

    what = "count of stuck apps"

    def metrics(self, readings: list, now: dt.datetime) -> list[Metric]:
        stuck = sum(reading.stuck_apps(now) for reading in readings)
        return [Metric(HUBS_NAMESPACE, "AppsActivationStuck", float(stuck), "Count")]


class AgentBacklog(ReadyReadings):
    """``ERPlora/Hubs`` ``AgentOldestPendingAgeSeconds``: the oldest turn of the agent nobody has begun, of every ready
    business; 0 when none waits. One that runs, or that waits for somebody's yes, does not count."""

    what = "oldest waiting turn of the agent"

    def metrics(self, readings: list, now: dt.datetime) -> list[Metric]:
        oldest = min((reading.agent_since for reading in readings if reading.agent_since is not None), default=None)
        return [Metric(HUBS_NAMESPACE, "AgentOldestPendingAgeSeconds", seconds_since(oldest, now), "Seconds")]


def default_collectors() -> list[Collector]:
    """What each pass measures: the registry's metrics, the fiscal backlog, the apps stuck turning on and the agent's
    turns that wait."""
    return [registry_metrics, FiscalBacklog(), StuckActivations(), AgentBacklog()]


def cloudwatch_client():
    """CloudWatch in the task's region with the task role's credentials, failing within seconds when unreachable."""
    import boto3
    from botocore.config import Config

    return boto3.client(
        "cloudwatch",
        region_name=os.environ.get("AWS_REGION") or DEFAULT_REGION,
        config=Config(connect_timeout=5, read_timeout=10, retries={"max_attempts": 3, "mode": "standard"}),
    )


def _name(collector: Collector) -> str:
    return getattr(collector, "__name__", type(collector).__name__)


def _alone() -> bool:
    """A worker alone always publishes."""
    return True


class Emitter:
    """Measures and publishes, one pass at a time in the worker's ``Background("metrics")`` thread (``base.worker``),
    once every ``interval`` seconds of the worker's clock while ``leads()`` says this worker publishes (asked on every
    tick, which renews its lease); off (``METRICS_ENABLED``), it never starts a pass."""

    def __init__(
        self,
        *,
        enabled: bool = True,
        collectors: list[Collector] | None = None,
        client=None,
        interval: float = INTERVAL_SECONDS,
        leads: Callable[[], bool] = _alone,
    ) -> None:
        self.enabled = enabled
        self.leads = leads
        self.collectors = (default_collectors() if enabled else []) if collectors is None else collectors
        self.interval = interval
        self._client = client
        self._next: dt.datetime | None = None

    def start_due(self, now: dt.datetime, runner) -> bool:
        """Start a pass at ``now`` in ``runner`` (``base.worker.Background``) when on and this worker publishes, at once
        and then once ``interval`` passed since the last one started; whether it started. A pass still running is not
        started again: the next tick tries."""
        if not self.enabled or not self.leads() or (self._next is not None and now < self._next):
            return False
        if not runner.start(partial(self.publish, now)):
            return False
        self._next = now + dt.timedelta(seconds=self.interval)
        return True

    def publish(self, now: dt.datetime) -> int:
        """Measure everything at ``now`` and send each namespace in one ``PutMetricData``; how many values went out."""
        by_namespace: dict[str, list[dict]] = {}
        dimensions = [{"Name": "Environment", "Value": settings.ERPLORA_ENVIRONMENT}]
        for collect in self.collectors:
            try:
                measured = collect(now)
            except Exception:
                logger.exception(
                    "worker: the measure %s failed; its metrics are missing from this pass.", _name(collect)
                )
                continue
            finally:
                # A measure's connections (control's) are not handed to the next one broken.
                close_old_connections()
            for metric in measured:
                by_namespace.setdefault(metric.namespace, []).append(
                    {
                        "MetricName": metric.name,
                        "Dimensions": dimensions,
                        "Timestamp": now,
                        "Value": metric.value,
                        "Unit": metric.unit,
                    }
                )
        published = 0
        for namespace, data in by_namespace.items():
            try:
                self._cloudwatch().put_metric_data(Namespace=namespace, MetricData=data)
            except (BotoCoreError, ClientError):
                logger.exception(
                    "worker: CloudWatch did not take the %s metrics; the next pass sends them again.", namespace
                )
            else:
                published += len(data)
        logger.debug("worker: published %d metric(s).", published)
        return published

    def _cloudwatch(self):
        if self._client is None:
            self._client = cloudwatch_client()
        return self._client


def emitter(leads: Callable[[], bool]) -> Emitter:
    """The worker's emitter, publishing while ``leads()``: on with ``METRICS_ENABLED``; off, one line says so and it
    never starts a pass."""
    if not settings.METRICS_ENABLED:
        logger.info("worker: CloudWatch metrics are off (METRICS_ENABLED): nothing is published.")
        return Emitter(enabled=False)
    return Emitter(leads=leads)
