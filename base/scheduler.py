"""The apps' scheduled tasks, run by the worker (``base.worker``; VERIFACTU-F20).

A port of the old Hub's ``crates/runtime/src/scheduler.rs``. Every ``LiveAppConfig`` may declare
``scheduled_tasks``, a list of ``{"name", "operation", "cron", "catch_up", "pending"}``:

- ``operation`` is a command of the same app that runs without input; it runs as the system
  (``system_context``), never as a person;
- ``cron`` has five fields (minute, hour, day of the month, month, day of the week) and is read in
  UTC, whatever the business's zone: a programmer writes it months before anybody knows where the
  hub is;
- ``catch_up`` is ``"collapse"``: the times missed while the worker was stopped run once, then the
  task goes on from the next time after now;
- ``pending``, when declared, makes the task run on demand: it names a query of the same app, without input, that says
  from when the app has something for the task to do (``{"at": datetime | None}``), read from the app's own rows. The
  task then has no next run while ``at`` is ``None``, so the worker never enters the business for it; otherwise it
  runs at the first time of its cron at or after ``at`` that is still to come. The cron stays the fastest it runs:
  work overdue, a run that fails or a ``pending`` that fails waits for its next time, never a loop;
- ``paced_by_use``, when ``True``, keeps the task to the business's use: its next run wakes the business only while
  it is active (someone used it in the last ``base.hub_visits.ACTIVE_WINDOW``); otherwise it runs at the worker's
  check of every hour.

``sync`` writes the declarations to ``TaskSchedule`` when the worker starts, keeping the clock of the
tasks it already knew (``seed_module_tasks``); ``run_due`` runs what is due when the worker visits the business
(``process_once``): each row is claimed with ``SKIP LOCKED`` and its ``next_run`` moves in the same
transaction as the task's writes (``base.services.relay_runs.run_next_due_task``). A task that raises is logged
and rescheduled; the others still run. ``refresh``, at the end of every visit, works out again the next run of each
task on demand, after whatever the business did since: an operation that leaves work for one records its event, whose
notice brings the visit. ``check_scheduled_tasks`` (``base.E001``–``E003``, ``base.E022``) refuses a declaration the
engine could not run, at ``manage.py check`` and before every command.

Every hub has its own schedule in its own database: the worker's visits (``base.hub_visits``) write it once per
process and run, under ``use_hub(hub)``, the tasks of its active apps on its own scope, waking the hub when the next of
them is due.
Without a ``scope`` (a test that runs the tasks directly) they run on ``settings.WORKER_SCOPE_SLUG``'s.
"""

import datetime as dt
import logging
import re
from dataclasses import dataclass

import pydantic
from croniter import croniter
from django.conf import settings
from django.core import checks
from django.db import close_old_connections
from live.context import Scope, system_context
from live.meta import all_live_app_configs
from live.operations import UnknownOperation
from live.operations import get as get_operation

from base.services import relay_runs

logger = logging.getLogger(__name__)

COLLAPSE = "collapse"
#: The keys of a declaration; ``catch_up`` may be left out (it is ``collapse``), ``pending`` (it runs on its cron) and
#: ``paced_by_use`` (its time wakes the business whether someone uses it or not).
REQUIRED_KEYS = frozenset({"name", "operation", "cron"})
KEYS = REQUIRED_KEYS | {"catch_up", "pending", "paced_by_use"}
NAME_RE = re.compile(r"^[a-z][a-z0-9_]*$")
CRON_FIELDS = 5
#: At most this many tasks a tick: each run moves its row past now, so a tick ends long before.
MAX_PER_TICK = 50
#: What ``at`` is moved back by, so a time of the cron that is ``at`` itself is the next one.
JUST_BEFORE = dt.timedelta(microseconds=1)


@dataclass(frozen=True)
class ScheduledTask:
    """A task an app declares: its operation runs as the system every time ``cron`` (UTC) comes."""

    app_label: str
    name: str
    operation: str
    cron: str
    catch_up: str
    #: The query that says from when the task has work (``{"at": …}``); ``None``: it runs on its cron alone.
    pending: str | None = None
    #: Its time wakes the business only while it is active (used this week); otherwise it waits for the hourly check.
    paced_by_use: bool = False

    @property
    def key(self) -> str:
        return f"{self.app_label}.{self.name}"


def tasks() -> list[ScheduledTask]:
    """Every task the installed apps declare (``LiveAppConfig.scheduled_tasks``)."""
    return [
        ScheduledTask(
            app_label=config.label,
            name=entry["name"],
            operation=entry["operation"],
            cron=entry["cron"],
            catch_up=entry.get("catch_up", COLLAPSE),
            pending=entry.get("pending"),
            paced_by_use=bool(entry.get("paced_by_use", False)),
        )
        for config in all_live_app_configs()
        for entry in getattr(config, "scheduled_tasks", [])
    ]


def paced_by_use(declared: list[ScheduledTask] | None = None) -> frozenset[tuple[str, str]]:
    """The tasks (``(app_label, name)``) that keep to the business's use: the apps', unless ``declared``."""
    return frozenset((task.app_label, task.name) for task in _declared(declared) if task.paced_by_use)


def next_after(cron: str, now: dt.datetime) -> dt.datetime:
    """The first time of ``cron`` (UTC) strictly after ``now``, as an aware UTC datetime."""
    return croniter(cron, now.astimezone(dt.UTC)).get_next(dt.datetime)


def sync(now: dt.datetime, *, declared: list[ScheduledTask] | None = None) -> None:
    """Write the declared tasks (the apps', unless ``declared``) to the schedule; forget the others.

    A new task is due at its first time after ``now``; a known one keeps its clock.
    """
    declared = tasks() if declared is None else declared
    relay_runs.sync_task_schedules(
        (
            task.app_label,
            task.name,
            task.operation,
            task.cron,
            next_after(task.cron, now),
        )
        for task in declared
    )


def run_due(
    now: dt.datetime,
    *,
    scope: Scope | None = None,
    active: frozenset[str] | None = None,
    declared: list[ScheduledTask] | None = None,
) -> list[str]:
    """Run every task due at ``now``, one transaction each; return those that ran (``<app>.<name>``).

    ``scope``: whose they are, the system's scope they run on (a hub's own, ``host`` and its slug, in the worker's visit
    to the hub: their live notices go on its channel); without one, ``WORKER_SCOPE_SLUG``'s (a test that runs
    the tasks directly). ``active``: the apps that are on there; a task of another app is not even claimed: it costs no
    transaction and waits for its app. ``declared``: the tasks whose ``pending`` moves them (the apps', unless given).
    The connections are released after each task, so the worker never idles holding one.
    """
    scope = _scope(scope)
    pending = {task.key: task.pending for task in _declared(declared)}

    def execute(name: str) -> None:
        _execute(name, scope=scope)

    def reschedule(key: str, cron: str, at: dt.datetime) -> dt.datetime | None:
        return _next_run(cron, pending.get(key), at, scope)

    ran: list[str] = []
    for _ in range(MAX_PER_TICK):
        outcome = relay_runs.run_next_due_task(now, execute=execute, reschedule=reschedule, apps=active)
        close_old_connections()
        if outcome is None:
            break
        name, finished = outcome
        if finished:
            ran.append(name)
    return ran


def refresh(
    now: dt.datetime,
    *,
    scope: Scope | None = None,
    active: frozenset[str] | None = None,
    declared: list[ScheduledTask] | None = None,
) -> None:
    """Move every task on demand of an app in ``active`` (of any app, without it) to its next run after ``now``, as its
    ``pending`` says, in one transaction: the end of a visit, after whatever the business did since its last run.
    ``scope`` and ``declared``, as ``run_due``'s."""
    scope = _scope(scope)
    on_demand = {
        task.key: task
        for task in _declared(declared)
        if task.pending is not None and (active is None or task.app_label in active)
    }

    def reschedule(key: str, cron: str, at: dt.datetime) -> dt.datetime | None:
        return _next_run(cron, on_demand[key].pending, at, scope)

    relay_runs.refresh_task_schedules(
        now, tasks=[(task.app_label, task.name) for task in on_demand.values()], reschedule=reschedule
    )


def _scope(scope: Scope | None) -> Scope:
    return Scope("host", settings.WORKER_SCOPE_SLUG) if scope is None else scope


def _declared(declared: list[ScheduledTask] | None) -> list[ScheduledTask]:
    return tasks() if declared is None else declared


def _next_run(cron: str, pending: str | None, now: dt.datetime, scope: Scope) -> dt.datetime | None:
    """The next run after ``now`` of a task on ``cron``: its next time; with ``pending``, its first time at or after
    the one ``pending`` says, or none when it says none. A ``pending`` that fails is logged and the task keeps to its
    cron."""
    if pending is None:
        return next_after(cron, now)
    try:
        at = _pending_at(pending, scope)
    except Exception:
        logger.exception("scheduler: %s failed; its task runs at the next time of its cron (%s).", pending, cron)
        return next_after(cron, now)
    return None if at is None else next_after(cron, max(at - JUST_BEFORE, now))


def _pending_at(name: str, scope: Scope) -> dt.datetime | None:
    operation = get_operation(name)
    return operation(system_context(scope), operation.input()).at


def _execute(name: str, scope: Scope) -> None:
    operation = get_operation(name)
    operation(system_context(scope), operation.input())


# ── The check of the declarations ──────────────────────────────────────────────────────────────


@checks.register("base")
def check_scheduled_tasks(app_configs=None, **kwargs) -> list[checks.CheckMessage]:
    """The scheduled tasks of every app of ours (whatever ``app_configs`` ``manage.py check`` passes)."""
    return scheduled_task_errors(all_live_app_configs())


def scheduled_task_errors(configs) -> list[checks.CheckMessage]:
    errors: list[checks.CheckMessage] = []
    for config in configs:
        declared = getattr(config, "scheduled_tasks", [])
        if not isinstance(declared, list):
            errors.append(_shape(config, "scheduled_tasks", "is not a list"))
            continue
        names: set[str] = set()
        for entry in declared:
            errors.extend(_entry_errors(config, entry, names))
    return errors


def _entry_errors(config, entry, names: set[str]) -> list[checks.CheckMessage]:
    if (
        not isinstance(entry, dict)
        or not REQUIRED_KEYS <= set(entry)
        or set(entry) - KEYS
    ):
        return [
            _shape(
                config,
                repr(entry),
                "is not a dict with name, operation and cron, and maybe catch_up, pending and paced_by_use",
            )
        ]
    key = f"{config.label}.{entry['name']}"
    if not isinstance(entry["name"], str) or not NAME_RE.match(entry["name"]):
        return [_shape(config, key, "has a name that is not lowercase snake_case")]
    if entry["name"] in names:
        return [_shape(config, key, "is declared twice")]
    names.add(entry["name"])
    if entry.get("catch_up", COLLAPSE) != COLLAPSE:
        return [
            _shape(
                config,
                key,
                f"has catch_up {entry['catch_up']!r}; the only one is {COLLAPSE!r}",
            )
        ]
    errors = []
    cron = entry["cron"]
    if (
        not isinstance(cron, str)
        or len(cron.split()) != CRON_FIELDS
        or not croniter.is_valid(cron)
    ):
        errors.append(
            checks.Error(
                f"Scheduled task {key} has the cron {cron!r}, which the scheduler cannot read.",
                hint="Five fields, read in UTC: minute hour day-of-month month day-of-week (e.g. '*/5 * * * *').",
                obj=config,
                id="base.E002",
            )
        )
    problem = _operation_problem(config.label, entry["operation"], "command")
    if problem:
        errors.append(
            checks.Error(
                f"Scheduled task {key} runs {entry['operation']!r}, {problem}.",
                hint="A scheduled task runs a command of its own app, as the system, without input.",
                obj=config,
                id="base.E003",
            )
        )
    errors.extend(_pending_errors(config, key, entry))
    return errors


def _pending_errors(config, key: str, entry: dict) -> list[checks.CheckMessage]:
    """``base.E022``: the ``pending`` a task declares is a query of its own app, without input, that says ``at``."""
    problem = _operation_problem(config.label, entry["pending"], "query") if "pending" in entry else ""
    if not problem:
        return []
    return [
        checks.Error(
            f"Scheduled task {key} reads when it has work from {entry['pending']!r}, {problem}.",
            hint='"pending" names a query of its own app, without input, that answers {"at": datetime | None}.',
            obj=config,
            id="base.E022",
        )
    ]


def _operation_problem(app_label: str, name: object, kind: str) -> str:
    try:
        operation = get_operation(name)
    except (UnknownOperation, TypeError):
        return "which is no operation"
    if operation.app_label != app_label:
        return "an operation of another app"
    if operation.kind != kind:
        return f"which is a {operation.kind}, not a {kind}"
    if kind == "query" and "at" not in operation.output.model_fields:
        return "whose answer has no «at»"
    try:
        operation.input()
    except (pydantic.ValidationError, TypeError):
        return "whose input cannot be built without data"
    return ""


def _shape(config, what: str, problem: str) -> checks.Error:
    return checks.Error(
        f"Scheduled task {what} of {config.label} {problem}.",
        hint='Declare {"name": ..., "operation": "<app>.<entity>.<action>", "cron": "* * * * *", "catch_up": "collapse"}, '
        'and "pending": "<app>.<entity>.<action>" for a task that runs on demand.',
        obj=config,
        id="base.E001",
    )
