"""The jobs that wait and who there is to print them, per function and without operations: whether a device set up here
prints its receipts, and how many of its jobs no device can print."""

import datetime as dt
from typing import NamedTuple

from django.db.models import Count, F, Min, Q, QuerySet
from django.utils import timezone

from apps.printing.models import PrintDevice, Printer, PrintJob

from .device_reads import active_devices, devices_on, signed_out_by_the_plan
from .words import device_error

#: A job that has waited this long with no device there to print it rings the bell: not every till that restarts
#: (the old hub's ``UNDRAINED_ALERT_SECONDS``).
STALLED_AFTER = dt.timedelta(seconds=60)

PENDING = Q(status=PrintJob.Status.PENDING)
SENT = Q(status=PrintJob.Status.SENT)
#: A printer answers while nothing failed on it since it last printed; one that does not is the printers' «With errors»
#: (``printer_state``): its device is on, but it said the printer did not answer (switched off, off the network).
ANSWERS = Q(last_failed_at__isnull=True) | Q(last_printed_at__gte=F("last_failed_at"))
SILENT = Q(last_failed_at__isnull=False) & (Q(last_printed_at__isnull=True) | Q(last_printed_at__lt=F("last_failed_at")))
#: Nobody knows whether their paper came out: they wait for a person (PRINTING-F14).
UNKNOWN = Q(status=PrintJob.Status.UNKNOWN)


def queue_counts() -> dict:
    """A queue's jobs by state, for an aggregate or an annotation over jobs: waiting (and since when the oldest), sent,
    failed and unknown."""
    return {
        "pending": Count("id", filter=PENDING),
        "oldest": Min("created_at", filter=PENDING),
        "sent": Count("id", filter=Q(status=PrintJob.Status.SENT)),
        "failed": Count("id", filter=Q(status=PrintJob.Status.FAILED)),
        "unknown": Count("id", filter=UNKNOWN),
    }


def _takeable(
    devices: QuerySet[PrintDevice], usages: list[str], *, answering: bool = False
) -> tuple[set[tuple[str, str]], Q]:
    """What ``devices`` print: the (function, paper) of the active printers they reach, and the waiting jobs they take;
    ``answering``: only through the printers that answer (:data:`ANSWERS`).

    A device prints the active printers it reaches: the jobs of those printers, and the jobs of a function no printer
    took yet on the paper of one of them (``printing.job.claim``).
    """
    reached = Printer.objects.filter(is_active=True, devices__in=devices)
    if answering:
        reached = reached.filter(ANSWERS)
    papers = {
        (usage, PrintJob.Format.A4 if kind == Printer.Kind.SYSTEM else PrintJob.Format.RECEIPT)
        for usage, kind in reached.filter(usage__in=usages).values_list("usage", "kind").distinct()
    }
    takeable = Q(printer__in=reached)
    for usage, paper in papers:
        takeable |= Q(printer__isnull=True, usage=usage, format=paper)
    return papers, takeable


def _waiting_for_nobody(usages: list[str], takeable: Q, since=None) -> dict[str, int]:
    """Per function, how many of its jobs wait (queued at ``since`` or before, if given) that ``takeable`` leaves."""
    jobs = PrintJob.objects.filter(PENDING, usage__in=usages)
    if since is not None:
        jobs = jobs.filter(created_at__lte=since)
    rows = jobs.values("usage").annotate(waiting=Count("id"), takeable=Count("id", filter=takeable))
    return {row["usage"]: row["waiting"] - row["takeable"] for row in rows}


def coverage(usages: list[str]) -> dict[str, tuple[bool, int]]:
    """Per function: whether a device set up here reaches an active printer of it on receipt paper, and how many of
    its jobs wait that no device set up here can print.

    Set up is enough, as the old hub's registration for a station: a device off right now is not a step undone, nor a
    device to set up (:func:`stalled` says whether it is on). Only waiting jobs count: one a device has is that
    device's, and one that ended waits for nobody.
    """
    papers, takeable = _takeable(active_devices(), usages)
    jobs = _waiting_for_nobody(usages, takeable)
    return {usage: ((usage, PrintJob.Format.RECEIPT) in papers, jobs.get(usage, 0)) for usage in usages}


class Stalled(NamedTuple):
    """A function's jobs that have waited :data:`STALLED_AFTER` or more and that nothing prints, by why."""

    #: No device there can print them: none set up here reaches them, or the one that does gave no news lately (off).
    device_off: int
    #: The device that prints them is on, but their printer does not answer: they wait, or the device is trying again.
    printer_silent: int


def stalled_by_cause(usages: list[str]) -> dict[str, Stalled]:
    """Per function, the bell's «Nothing is printing», by why: its jobs that have waited :data:`STALLED_AFTER` or more
    and that no device there can print (one set up here whose last news is within :data:`SEEN_WITHIN`, the old hub's
    ``print_hosts::is_undrained``), and those a device on takes only through printers that do not answer."""
    now = timezone.now()
    since = now - STALLED_AFTER
    on = devices_on(now)
    _papers, reached = _takeable(on, usages)
    _papers, answered = _takeable(on, usages, answering=True)
    rows = (
        PrintJob.objects.filter(PENDING, usage__in=usages, created_at__lte=since)
        .values("usage")
        .annotate(waiting=Count("id"), reached=Count("id", filter=reached), answered=Count("id", filter=answered))
    )
    pending = {row["usage"]: row for row in rows}
    in_hand = _in_hand_on_silent_printers(usages, since)
    counts = {}
    for usage in usages:
        row = pending.get(usage, {"waiting": 0, "reached": 0, "answered": 0})
        silent = row["reached"] - row["answered"] + in_hand.get(usage, 0)
        counts[usage] = Stalled(device_off=row["waiting"] - row["reached"], printer_silent=silent)
    return counts


def _in_hand_on_silent_printers(usages: list[str], since: dt.datetime) -> dict[str, int]:
    """Per function, its jobs queued at ``since`` or before that a device has on a printer that does not answer: it is
    trying them again, and they come out no more than those that wait (no count that drops at each attempt)."""
    jobs = PrintJob.objects.filter(SENT, usage__in=usages, created_at__lte=since, printer__in=Printer.objects.filter(SILENT))
    return dict(jobs.values("usage").annotate(n=Count("id")).values_list("usage", "n"))


def stalled(usages: list[str]) -> dict[str, int]:
    """Per function, how many of its jobs ring the bell's «Nothing is printing» (:func:`stalled_by_cause`): a device
    set up but off prints nothing, and neither does one on whose printer does not answer."""
    return {usage: sum(counts) for usage, counts in stalled_by_cause(usages).items()}


def silent_printer_errors(usages: list[str]) -> dict[str, str]:
    """Per function with an active printer that does not answer, why, in words: the last error of the one that failed
    last (what its device said)."""
    silent = Printer.objects.filter(SILENT, is_active=True, usage__in=usages).order_by("usage", "-last_failed_at")
    errors: dict[str, str] = {}
    for usage, error in silent.values_list("usage", "last_error"):
        errors.setdefault(usage, device_error(error))
    return errors


def signed_out_usages(usages: list[str]) -> set[str]:
    """The functions with an active printer that a device signed out by the plan's cap of devices reaches: when their
    jobs wait for nobody, that is why, and not a device switched off."""
    reached = Printer.objects.filter(is_active=True, usage__in=usages, devices__in=signed_out_by_the_plan())
    return set(reached.values_list("usage", flat=True))


def waits_for_device(job: PrintJob) -> bool:
    """Whether ``job`` waits in the queue with no device there to print it, as :func:`stalled` counts one but from the
    moment it is queued: nothing has printed it, and nothing will until such a device is set up or on."""
    _papers, takeable = _takeable(devices_on(timezone.now()), [job.usage])
    return PrintJob.objects.filter(PENDING, pk=job.pk).exclude(takeable).exists()
