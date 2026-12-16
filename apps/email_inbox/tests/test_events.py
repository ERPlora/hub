"""The email inbox's events: their names follow ``email_inbox.<entity>.<fact>`` and are the ones its WORKBOOK says it
tells, no more and no fewer."""

import re
from pathlib import Path

from apps.email_inbox import events

WORKBOOK = Path(__file__).resolve().parents[1] / "WORKBOOK.md"


def told_by_the_workbook() -> set[str]:
    text = WORKBOOK.read_text(encoding="utf-8")
    section = text.split("### Lo que avisa", 1)[1].split("###", 1)[0]
    return set(re.findall(r"`(email_inbox\.[a-z_]+\.[a-z_]+)`", section))


def test_every_event_is_named_by_entity_and_fact():
    for name in events.ALL:
        assert re.fullmatch(r"email_inbox\.[a-z_]+\.[a-z_]+", name), name
        fact = name.rsplit(".", 1)[1]
        # A past participle: the regular ones end in «ed».
        assert fact.endswith("ed") or fact in {"sent", "read", "taken"}, name


def test_the_events_are_the_ones_the_workbook_tells():
    assert len(events.ALL) == len(set(events.ALL))
    assert set(events.ALL) == told_by_the_workbook()
