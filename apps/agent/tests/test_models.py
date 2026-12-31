"""What the business chose for an app is one row, never two."""

import pytest
from django.db import IntegrityError
from live.operations import atomic

from apps.agent.models import Assignment

from .conftest import HUB_DB


@HUB_DB
def test_an_app_has_one_choice():
    row = Assignment.objects.create(app="flow")
    assert row.id.version == 7
    assert (str(row), row.assigned) == ("flow", True)
    with pytest.raises(IntegrityError), atomic():
        Assignment.objects.create(app="flow", assigned=False)
