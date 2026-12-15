"""What the device asks of what somebody else assigned to a person: from an instant (the last 24 hours when it says
none), at most a hundred rows, twenty when it says nothing."""

import pytest
from pydantic import ValidationError

from apps.whatsapp_inbox.schemas.notices import AssignedNoticesIn


def test_the_device_asks_from_an_instant_twenty_rows_and_at_most_a_hundred():
    asked = AssignedNoticesIn()
    assert (asked.since, asked.limit) == (None, 20)
    assert AssignedNoticesIn(since="2026-10-15T10:00:00Z", limit=100).limit == 100
    for limit in (0, 101):
        with pytest.raises(ValidationError):
            AssignedNoticesIn(limit=limit)
    with pytest.raises(ValidationError):
        AssignedNoticesIn(since="yesterday")
