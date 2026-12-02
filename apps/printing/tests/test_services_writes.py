"""The nudge a job back in the queue records (``printing.job.queued``): base's /ws/print wakes the devices with it."""

from apps.printing.tests.conftest import HUB_DB, enqueue, printer, run
from apps.printing.tests.test_services import claim, events, expire

pytestmark = HUB_DB


def test_an_unknown_job_printed_again_wakes_the_devices_and_one_left_unknown_does_not():
    till = printer("Till")
    queued = enqueue().job
    claim(till)
    expire(queued.id)
    before = len(events("printing.job.queued"))
    claim(printer("Kitchen", usage="kitchen", address="10.0.0.2"))  # leaves the expired lease unknown
    assert len(events("printing.job.queued")) == before
    run("printing.job.retry", {"job_id": str(queued.id)})
    assert len(events("printing.job.queued")) == before + 1
    assert events("printing.job.queued")[-1]["id"] == str(queued.id)
