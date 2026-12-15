"""A paper sent to Printing's queue may wait there for a device: «Sent to Till.» while no device prints that printer is
a paper the person believes printed and nobody prints. So every operation that answers with a queued job (its
``job_id``) also says whether that job waits (``waits_for_device``), and the screen says it with the Hub's common
notice."""

from live.operations import registry


def missing_wait(outputs: dict[str, set[str]]) -> list[str]:
    """The operations whose answer names a queued job without saying whether it waits."""
    return sorted(name for name, fields in outputs.items() if "job_id" in fields and "waits_for_device" not in fields)


def test_counts_an_answer_with_a_job_and_without_its_wait():
    outputs = {
        "a.thing.print": {"job_id", "printer"},
        "b.thing.print": {"job_id", "printer", "waits_for_device"},
        "c.station.get": {"printer_name"},
    }
    assert missing_wait(outputs) == ["a.thing.print"]


def test_every_answer_with_a_queued_job_says_whether_it_waits():
    outputs = {name: set(getattr(op.output, "model_fields", None) or {}) for name, op in registry.items()}
    assert any("job_id" in fields for fields in outputs.values()), "no operation answers with a job: the scan is blind"
    assert missing_wait(outputs) == []
