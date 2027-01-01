"""0002: what is kept of an app is the business's choice, and going back leaves only what the agent is assigned to."""

from importlib import import_module

from django.apps import apps
from django.db import connections

from apps.agent.models import Assignment
from base.tenancy.context import current_alias

from .conftest import HUB_DB

MIGRATION = import_module("apps.agent.migrations.0002_unassigned_is_what_is_kept")


@HUB_DB
def test_going_back_an_app_it_was_removed_from_is_not_assigned():
    Assignment.objects.create(app="flow")
    Assignment.objects.create(app="whatsapp_inbox", assigned=False)
    with connections[current_alias()].schema_editor() as editor:
        MIGRATION.forget_the_removed(apps, editor)
    assert list(Assignment.objects.values_list("app", flat=True)) == ["flow"]
