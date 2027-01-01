"""Guardrail of the hours written inside a translation: an English text writes an hour as its screens do, «9:00 AM».

The screens write an hour in the reader's language (``formatTimeOfDay`` of @erplora/ui): «6:00 PM» in English, «18:00»
in Spanish. A translation that carries an hour of its own (an example, the factory week) is read beside them, so its
English writes the hour with AM or PM too: «Monday to Friday from 9:00 to 18:00» reads under fields that say «9:00 AM».
And with the narrow no-break space the formatter puts before them (U+202F), or a phone breaks the line in the middle
of an hour: «2:00» at the end of one line and «PM» at the start of the next. The Spanish keeps its 24 hours, as its
screens do. What is between quotes (“17:30”) is what somebody types, quoted as it is typed.

Static and fast: a pure function over a text, proven by made-up offenders (the positive control), then run over the
English of every screen (``frontend/locale/en.json`` of base and of each app) and over the English source of every
sentence of the server (the ``msgid`` of each catalog of base and of each app). The sentences the server composes with
an hour are judged by ``tests/test_guardrails_clock_in_sentences.py``.
"""

import json
import re
from collections.abc import Iterator
from pathlib import Path

from python_sources import HUB_DIR

from base.tests.po import po_messages

#: A time of the clock with no AM or PM after it, joined to it by a narrow no-break space.
CLOCK = re.compile(r"(?<![\d.])(?<!\d:)\d{1,2}:\d{2}(?!\d)(?!:\d)(?! (?:AM|PM))")
#: Words quoted as somebody types them.
QUOTED = re.compile(r"“[^”]*”")
ROOTS = ("base", "apps")
SAID = "9:00\\u202fAM: AM or PM after a narrow no-break space"


def hours_without_am_pm(text: str) -> list[str]:
    """Each hour ``text`` writes in 24 hours or with its AM or PM loose, outside what it quotes."""
    return CLOCK.findall(QUOTED.sub("", text))


def msgids(catalog: Path) -> list[str]:
    """The English source of each sentence of a ``.po`` catalog, both forms of a plural one."""
    return [text for message in po_messages(catalog) for text in _as_tuple(message.id)]


def _as_tuple(value: str | tuple[str, ...]) -> tuple[str, ...]:
    return value if isinstance(value, tuple) else (value,)


def _leaves(value: object, key: str = "") -> Iterator[tuple[str, str]]:
    if isinstance(value, dict):
        for name, inner in value.items():
            yield from _leaves(inner, f"{key}.{name}" if key else name)
    elif isinstance(value, str):
        yield key, value


def test_the_check_catches_an_hour_written_in_24_hours_in_an_english_text():
    assert hours_without_am_pm("Monday to Friday from 9:00 to 18:00: the tables order then.") == ["9:00", "18:00"]
    assert hours_without_am_pm("one line per interval (10:00–14:00 and 17:00–20:00)") == [
        "10:00",
        "14:00",
        "17:00",
        "20:00",
    ]
    assert hours_without_am_pm("00:00–00:00 is open 24 hours.") == ["00:00", "00:00"]
    assert hours_without_am_pm("Due at 9:30 tomorrow, “the second”.") == ["9:30"]


def test_the_check_catches_an_am_or_pm_a_line_can_part_from_its_hour():
    assert hours_without_am_pm("Monday to Friday from 9:00 AM to 6:00 PM.") == ["9:00", "6:00"]


def test_the_check_lets_through_an_hour_written_as_the_screens_do_and_one_quoted_as_typed():
    for text in (
        "Monday to Friday from 9:00 AM to 6:00 PM.",
        "12:00 AM–12:00 AM is open 24 hours.",
        "She answers one of the options (“the 2nd”, “the second”, “17:30”).",
        "Delivery at {time}, a 16:9 picture, 24 hours, a timer at 1:05:30.",
    ):
        assert hours_without_am_pm(text) == [], text


def test_no_english_text_of_a_screen_writes_an_hour_otherwise_than_its_screens():
    found = [
        f"{path.relative_to(HUB_DIR)}: {key}: {', '.join(hours)}"
        for root in ROOTS
        for path in sorted((HUB_DIR / root).glob("**/frontend/locale/en.json"))
        if "node_modules" not in path.parts
        for key, text in _leaves(json.loads(path.read_text(encoding="utf-8")))
        if (hours := hours_without_am_pm(text))
    ]
    assert found == [], f"write the hour of an English text as its screens do ({SAID}):\n" + "\n".join(found)


def test_no_english_source_of_a_server_sentence_writes_an_hour_otherwise_than_its_screens():
    found = [
        f"{path.relative_to(HUB_DIR)}: {text}"
        for root in ROOTS
        for path in sorted((HUB_DIR / root).glob("**/locale/*/LC_MESSAGES/*.po"))
        for text in msgids(path)
        if hours_without_am_pm(text)
    ]
    assert found == [], f"write the hour of an English sentence as its screens do ({SAID}):\n" + "\n".join(found)
