"""An app the agent is assigned to is one row, never two."""

import pytest
from django.db import IntegrityError
from live.operations import atomic

from apps.agent.models import Assignment

from .conftest import HUB_DB


@HUB_DB
def test_an_app_is_assigned_once():
    row = Assignment.objects.create(app="flow")
    assert row.id.version == 7
    assert str(row) == "flow"
    with pytest.raises(IntegrityError), atomic():
        Assignment.objects.create(app="flow")
