"""Migration 0010 of the service app and 0007 of the appointment app, both ways, on a business's own database cloned
from the template and through the migrator's alias, as ``migrate_hubs`` runs them: a service and each service of an
appointment gain their processing and finishing minutes, 0 in the database too, so the code of before keeps writing
while the deploy migrates; going back takes both columns away from both tables."""

import pytest
from django.db import IntegrityError, transaction

from apps.whatsapp_inbox.tests.test_migrations import columns, database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

BEFORE = [("service", "0009_service_without_buffer_before")]
AFTER = [("service", "0010_service_processing_time"), ("appointment", "0007_line_processing_time")]
PHASES = {"processing_minutes", "finishing_minutes"}
TABLES = ("service_service", "appointment_appointmentservice")


def test_the_processing_time_comes_with_its_migrations_and_goes_back_with_them(database):
    old = migrate(database, BEFORE)
    assert not any(PHASES & columns(database, table) for table in TABLES)

    new = migrate(database, AFTER)
    assert all(PHASES <= columns(database, table) for table in TABLES)
    # The code of before writes a service without them: the database gives it none.
    written = old.get_model("service", "Service").objects.using(database.alias).create(name="Beard trim")
    Service = new.get_model("service", "Service")
    assert Service.objects.using(database.alias).values_list("processing_minutes", "finishing_minutes").get(
        pk=written.pk
    ) == (0, 0)
    with pytest.raises(IntegrityError), transaction.atomic(using=database.alias):
        Service.objects.using(database.alias).create(name="Colour", duration_minutes=30, processing_minutes=30)

    migrate(database, BEFORE)
    assert not any(PHASES & columns(database, table) for table in TABLES)
