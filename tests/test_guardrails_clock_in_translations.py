"""Guardrail of the hours written inside a translation: an English text writes an hour as English does, «9:00 AM».

The screens write an hour in the reader's language (``formatTimeOfDay`` of @erplora/ui): «6:00 PM» in English, «18:00»
in Spanish. A translation that carries an hour of its own (an example, the factory week) is read beside them, so its
English writes the hour with AM or PM too: «Monday to Friday from 9:00 to 18:00» reads under fields that say «9:00 AM».
The Spanish keeps its 24 hours, as its screens do. What is between quotes (“17:30”) is what somebody types, quoted as
it is typed.

Static and fast: a pure function over a text, proven by made-up offenders (the positive control), then run over the
English of every screen (``frontend/locale/en.json`` of base and of each app) and over the English source of every
sentence of the server (the ``msgid`` of each catalog of base and of each app). The sentences the server composes with
an hour are judged by ``tests/test_guardrails_clock_in_sentences.py``.
"""

import ast
import json
import re
from collections.abc import Iterator

from python_sources import HUB_DIR

#: A time of the clock with no AM or PM after it.
CLOCK = re.compile(r"(?<![\d.])(?<!\d:)\d{1,2}:\d{2}(?!\d)(?!:\d)(?!\s?(?:AM|PM|a\.m\.|p\.m\.))", re.IGNORECASE)
#: Words quoted as somebody types them.
QUOTED = re.compile(r"“[^”]*”")
ROOTS = ("base", "apps")


def hours_without_am_pm(text: str) -> list[str]:
    """Each hour ``text`` writes in 24 hours, outside what it quotes."""
    return CLOCK.findall(QUOTED.sub("", text))


def msgids(catalog: str) -> list[str]:
    """The English source of each sentence of a ``.po`` catalog, its continuation lines joined; obsolete ones (``#~``)
    are no sentence any more."""
    found: list[list[str]] = []
    current: list[str] | None = None
    for line in catalog.splitlines():
        if line.startswith(("msgid ", "msgid_plural ")):
            current = [ast.literal_eval(line.split(" ", 1)[1])]
            found.append(current)
        elif line.startswith('"') and current is not None:
            current.append(ast.literal_eval(line))
        else:
            current = None
    return [text for text in ("".join(parts) for parts in found) if text]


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


def test_the_check_lets_through_an_hour_with_am_or_pm_and_one_quoted_as_typed():
    for text in (
        "Monday to Friday from 9:00 AM to 6:00 PM.",
        "12:00 AM–12:00 AM is open 24 hours.",
        "Arrived at 6:10 PM",
        "From 9:30 a.m. on",
        "She answers one of the options (“the 2nd”, “the second”, “17:30”).",
        "Delivery at {time}, a 16:9 picture, 24 hours, a timer at 1:05:30.",
    ):
        assert hours_without_am_pm(text) == [], text


def test_the_catalog_reader_joins_the_lines_of_a_sentence_and_skips_the_obsolete():
    catalog = 'msgid ""\nmsgstr ""\n"Language: es\\n"\n\nmsgid "Opens at 9:00"\nmsgstr "Abre a las 9:00"\n\n'
    catalog += 'msgid ""\n"Two lines, "\n"closes at \\"18:00\\""\nmsgstr "x"\n\n#~ msgid "Old at 7:00"\n#~ msgstr "x"\n'
    assert msgids(catalog) == ["Opens at 9:00", 'Two lines, closes at "18:00"']


def test_no_english_text_of_a_screen_writes_an_hour_in_24_hours():
    found = [
        f"{path.relative_to(HUB_DIR)}: {key}: {', '.join(hours)}"
        for root in ROOTS
        for path in sorted((HUB_DIR / root).glob("**/frontend/locale/en.json"))
        if "node_modules" not in path.parts
        for key, text in _leaves(json.loads(path.read_text(encoding="utf-8")))
        if (hours := hours_without_am_pm(text))
    ]
    assert found == [], "write the hour of an English text with AM or PM (9:00 AM, 6:00 PM):\n" + "\n".join(found)


def test_no_english_source_of_a_server_sentence_writes_an_hour_in_24_hours():
    found = [
        f"{path.relative_to(HUB_DIR)}: {text}"
        for root in ROOTS
        for path in sorted((HUB_DIR / root).glob("**/locale/*/LC_MESSAGES/*.po"))
        for text in msgids(path.read_text(encoding="utf-8"))
        if hours_without_am_pm(text)
    ]
    assert found == [], "write the hour of an English sentence with AM or PM (9:00 AM, 6:00 PM):\n" + "\n".join(found)
