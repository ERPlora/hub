"""Events of the printing app (``printing.<entity>.<fact>``) and its reactions: none.

services/ records them in the outbox, in the command's transaction; live.py names the ones that re-run
each live query. They carry ids only, never the document (it may hold a customer's name or tax id).
``printing.job.queued`` is also the nudge base's ``/ws/print`` turns into a ``wake`` for the devices
(WORKBOOK «Contrato con la plataforma»).

No reactions: whoever prints calls ``printing.job.create`` by name, inside its own transaction.
"""

from typing import Any

from live.context import Scope, system_context
from live.operations import get

SETTINGS_UPDATED = "printing.settings.updated"
PRINTER_CREATED = "printing.printer.created"
PRINTER_UPDATED = "printing.printer.updated"
JOB_QUEUED = "printing.job.queued"
JOB_CLAIMED = "printing.job.claimed"
JOB_PRINTED = "printing.job.printed"
JOB_FAILED = "printing.job.failed"
#: Nobody knows whether a job's paper came out (the printer cut off with part of it written, or its device did not
#: answer in time): it is left «unknown» for a person, and never handed out again by itself.
JOB_OUTCOME_UNKNOWN = "printing.job.outcome_unknown"
JOB_RETRIED = "printing.job.retried"
JOB_CANCELLED = "printing.job.cancelled"
#: The hourly prune forgot the jobs that ended over 30 days ago (PRINTING-F20); it carries how many.
JOB_PRUNED = "printing.job.pruned"
#: A device was set up to print (or printed for the first time from it, by whoever sets up printers), changed
#: (its name or its printers) or retired (PRINTING-F18). They carry the registration's id, never the device's own.
DEVICE_REGISTERED = "printing.device.registered"
DEVICE_UPDATED = "printing.device.updated"
DEVICE_RETIRED = "printing.device.retired"

ALL = [
    SETTINGS_UPDATED,
    PRINTER_CREATED,
    PRINTER_UPDATED,
    JOB_QUEUED,
    JOB_CLAIMED,
    JOB_PRINTED,
    JOB_FAILED,
    JOB_OUTCOME_UNKNOWN,
    JOB_RETRIED,
    JOB_CANCELLED,
    JOB_PRUNED,
    DEVICE_REGISTERED,
    DEVICE_UPDATED,
    DEVICE_RETIRED,
]
#: The system's own upkeep, never something done in the business: no automation starts on it.
SYSTEM_ONLY = [JOB_PRUNED]
#: Every change of the devices that print.
DEVICE_EVENTS = [DEVICE_REGISTERED, DEVICE_UPDATED, DEVICE_RETIRED]
#: Every change of the queue: what re-runs the screens that show it.
JOB_EVENTS = [JOB_QUEUED, JOB_CLAIMED, JOB_PRINTED, JOB_FAILED, JOB_OUTCOME_UNKNOWN, JOB_RETRIED, JOB_CANCELLED, JOB_PRUNED]

#: What changes whether a device set up here reaches an active printer of a function (the Home's «Set up your
#: printer»): a device set up (also by printing from it), changed or retired, and a printer switched off or on, or
#: moved to another function or connection. Never a printer just added: no device reaches it yet.
COVERAGE_EVENTS = [PRINTER_UPDATED, *DEVICE_EVENTS]
#: What changes how many jobs of a function wait that nothing prints (the bell's «Nothing is printing»): a job queued
#: (new, retried, back from a device that did not answer, moved off a printer), one failed back to the queue, one
#: cancelled, a print (its printer answers again, and so prints what waits on it), one left unknown (no longer tried on
#: a printer that does not answer), and what changes who reaches their printers. Never a claim alone (it only takes what
#: a device already reaches, and one tried again on a printer that does not answer still counts; setting a device up by
#: printing records its own event), a retry (it records ``queued`` too) nor a prune (it forgets ended jobs only).
UNATTENDED_EVENTS = [JOB_QUEUED, JOB_FAILED, JOB_CANCELLED, JOB_PRINTED, JOB_OUTCOME_UNKNOWN, *COVERAGE_EVENTS]
#: What changes how many jobs of a function are unknown (the bell's «Check the paper»): one left unknown, and one that
#: stops being so because a person printed it again or cancelled it, its device confirmed it late or the prune forgot it.
UNKNOWN_EVENTS = [JOB_OUTCOME_UNKNOWN, JOB_RETRIED, JOB_CANCELLED, JOB_PRINTED, JOB_PRUNED]
#: What changes how many jobs of a function failed for good (the bell's «Printing failed in “…”»): one that used its
#: last attempt, and one a person prints again or cancels, or the prune forgets.
FAILED_EVENTS = [JOB_FAILED, JOB_RETRIED, JOB_CANCELLED, JOB_PRUNED]

#: Event of another app → the operation of this app that reacts to it: none (see above).
REACTIONS: dict[str, str] = {}


def choices() -> dict:
    """The data of its events that only take the values of a list, by event, with the words of each (FLOW-F10)."""
    from .models import PrintJob, Usage  # the models are not loaded yet when this module is

    return {JOB_QUEUED: {"kind": PrintJob.Kind, "usage": Usage}}


def react(scope: Scope, name: str, payload: dict[str, Any]):
    """Run this app's reaction to the event ``name`` of ``scope``; ``None``: it reacts to none."""
    operation_name = REACTIONS.get(name)
    if operation_name is None:
        return None
    reaction = get(operation_name)
    return reaction(system_context(scope), reaction.input.model_validate(payload))
