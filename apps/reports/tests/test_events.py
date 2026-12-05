"""Reports' event vocabulary: ``reports.<entity>.<fact in the past tense>``. It reacts to no event of another app."""

import re

from live.operations import NAME_RE

from apps.reports import events

PAST_FACT = re.compile(r"^reports\.(report|block)\.[a-z_]+ed$")


def declared():
    return {name: value for name, value in vars(events).items() if name.isupper() and isinstance(value, str)}


def test_the_seven_events():
    assert declared() == {
        "REPORT_CREATED": "reports.report.created",
        "REPORT_UPDATED": "reports.report.updated",
        "REPORT_DELETED": "reports.report.deleted",
        "BLOCK_CALCULATED": "reports.block.calculated",
        "BLOCK_CREATED": "reports.block.created",
        "BLOCK_UPDATED": "reports.block.updated",
        "BLOCK_DELETED": "reports.block.deleted",
    }


def test_every_event_is_app_entity_fact_in_the_past():
    for value in declared().values():
        assert NAME_RE.match(value), value
        assert PAST_FACT.match(value), value


def test_all_lists_every_event_once_and_nothing_is_reacted_to():
    assert events.ALL == list(declared().values())
    assert not hasattr(events, "REACTIONS")
