"""Migration 0013 of the printing app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. Forward, the queue takes a QR card and nothing already there changes.
Back, a QR card job goes: the queue of then has no word for it and no app of then prints it; the rest stay."""

import pytest
from django.db import IntegrityError, transaction

from base.tests.hub_migration import database, migrate

#: The fixture of a business's database cloned from the template.
__all__ = ["database"]

APP = "printing"
BEFORE = [(APP, "0012_custom_data")]
AFTER = [(APP, "0013_document_type_qr_card")]


def jobs(state, database):
    return state.get_model(APP, "PrintJob").objects.using(database.alias)


def test_a_qr_card_job_comes_in_and_goes_back_out_with_the_rest_kept(database):
    before = migrate(database, BEFORE)
    with pytest.raises(IntegrityError), transaction.atomic(using=database.alias):
        jobs(before, database).create(job_key="early", usage="receipt", document_type="qr_card")

    after = migrate(database, AFTER)
    jobs(after, database).create(job_key="card", usage="receipt", document_type="qr_card")
    jobs(after, database).create(job_key="ticket", usage="receipt", document_type="receipt")

    before = migrate(database, BEFORE)
    assert list(jobs(before, database).values_list("job_key", flat=True)) == ["ticket"]
