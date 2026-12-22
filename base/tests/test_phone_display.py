"""A phone as a person reads it, written by the server as the screens write it (``base/frontend/lib/phone-display.ts``):
both are held to the same cases."""

import json
from pathlib import Path

import pytest

from base.phone_display import format_phone

CASES = json.loads((Path(__file__).parents[1] / "frontend/lib/phone-display.cases.json").read_text())


@pytest.mark.parametrize(("stored", "shown"), CASES)
def test_a_phone_is_written_as_the_screens_write_it(stored, shown):
    assert format_phone(stored) == shown
