"""The wake of the print channel: live subscriptions to the newest waiting jobs of each printer the device reaches and of
each role it prints, whose results say that a job was queued for the device."""

import json

from live.broker import broker
from live.executor import Stream, Subscription, executor

from base.ws_print.devices import Device
from base.ws_print.printing import JOB_LIST, _operation

#: Waiting jobs of each printer and role the wake watches, newest first: a job just queued is always among them, and 20
#: of the longest rows printing lists (about 170 KiB) stay under a live result's cap (``live.sse.MAX_RESULT_BYTES``).
WAKE_WINDOW = 20


class WakeMixin:
    """The live subscriptions of a ``PrintSocket`` (``base.ws_print.protocol``), kept on its device."""

    async def _follow(self) -> None:
        """Subscribe the device to the live broker: the waiting jobs of each printer it reaches, whatever their function
        (a kitchen station may send its bar dishes to the kitchen's printer, and the claim of the kitchen takes them),
        and those of each role it prints, for the ones with no printer yet."""
        device = self.device
        if not device.roles:
            return
        stream = Stream(device.ctx)
        op = _operation(JOB_LIST)
        for printer_id in device.printers:
            stream.subs[printer_id] = _subscription(op, printer_id, {"printer_id": printer_id})
        for role in device.roles:
            stream.subs[role] = _subscription(op, role, {"usage": role})
        device.stream = stream
        # Listening before the first run: no COMMIT after ``ready`` is missed (live.broker.Broker.register).
        await broker.register(stream)
        await executor.run_all(stream)

    def _unfollow(self) -> None:
        device = self.device
        if device is None or device.stream is None:
            return
        stream, device.stream = device.stream, None
        stream.closed = True
        broker.unregister(stream)
        executor.forget(stream)


def _subscription(op, sub_id: str, jobs: dict) -> Subscription:
    params = {"status": "pending", **jobs, "limit": WAKE_WINDOW, "sort": "created_at", "dir": "desc"}
    return Subscription(id=sub_id, op=op, params=op.input.model_validate(params))


def _watched(device: Device, sub_id: str, rows: list[dict]) -> tuple[str, set[tuple]]:
    """The role a wake result is for and the waiting jobs it counts: a printer's counts all of its jobs, for the printer's
    role; a role's counts only its jobs with no printer yet, as one on a printer is that printer's subscription's news
    (or no business of this device's, if it does not reach it)."""
    role = device.printers.get(sub_id)
    if role is not None:
        return role, {_waiting(row) for row in rows}
    return sub_id, {_waiting(row) for row in rows if row.get("printer_id") is None}


def _waiting(job: dict) -> tuple:
    """A waiting job as the wake tells it apart: the job and its last retry, so somebody retrying a job that was
    already waiting is news too."""
    return job["id"], job.get("retried_at")


def _decode_frame(item: bytes) -> tuple[str, dict]:
    """The event and the data of one frame of a live stream (``live.sse.frame``)."""
    event, data = "", {}
    for line in item.decode().splitlines():
        if line.startswith("event: "):
            event = line.removeprefix("event: ")
        elif line.startswith("data: "):
            data = json.loads(line.removeprefix("data: "))
    return event, data
