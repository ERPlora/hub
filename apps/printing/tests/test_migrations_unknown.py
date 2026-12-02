"""Migration 0009 of the printing app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. Forward, a job can be «unknown» (nobody knows whether its paper came
out) and nothing already there changes. Back, an unknown job becomes a failed one, the state the queue knew for a job
it gave up on: it keeps its document and a person still retries or cancels it."""

from base.tests.hub_migration import database, migrate

#: The fixture of a business's database cloned from the template.
__all__ = ["database"]

APP = "printing"
BEFORE = [(APP, "0008_printer_profile")]
AFTER = [(APP, "0009_job_status_unknown")]


def jobs(state, database):
    return state.get_model(APP, "PrintJob").objects.using(database.alias)


def test_an_unknown_job_goes_back_as_a_failed_one_and_the_rest_stay(database):
    migrate(database, BEFORE)
    after = migrate(database, AFTER)
    sent_at = "2026-11-30T10:00:00Z"
    jobs(after, database).create(job_key="cut", usage="receipt", document_type="receipt", status="unknown", sent_at=sent_at)
    jobs(after, database).create(job_key="queued", usage="receipt", document_type="receipt")

    before = migrate(database, BEFORE)
    rows = {row["job_key"]: row for row in jobs(before, database).values("job_key", "status", "failed_at")}
    assert (rows["cut"]["status"], rows["cut"]["failed_at"].isoformat()) == ("failed", "2026-11-30T10:00:00+00:00")
    assert (rows["queued"]["status"], rows["queued"]["failed_at"]) == ("pending", None)
