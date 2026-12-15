"""What the bell and the device ask of the inbox: the device asks from an instant (the last 24 hours when it says none),
at most a hundred rows, twenty when it says nothing."""

import pytest
from pydantic import ValidationError

from apps.email_inbox.schemas.notices import NoticesIn


def test_the_device_asks_from_an_instant_twenty_rows_and_at_most_a_hundred():
    asked = NoticesIn()
    assert (asked.since, asked.limit) == (None, 20)
    assert NoticesIn(since="2026-10-15T10:00:00Z", limit=100).limit == 100
    for limit in (0, 101):
        with pytest.raises(ValidationError):
            NoticesIn(limit=limit)
    with pytest.raises(ValidationError):
        NoticesIn(since="yesterday")
