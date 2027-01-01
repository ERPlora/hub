"""Guardrail of the hours the tests expect: an English text of a test writes an hour in 12 hours, as the screens do.

The screens and the server write an hour in the reader's language (``formatTimeOfDay`` of @erplora/ui,
``base.business.time_text``): «10:00 AM» in English, «10:00» in Spanish. A test that writes the English hour by hand in
24 hours expects what no screen says, and falls in every branch once the card says it as the screens do (hub#5552:
«Lucía Pérez · Friday, Jan. 8, 2027 · 10:00 · Ana López»). An English hour in a test carries its AM or PM, or comes
from ``time_text``.

English is the value of an ``"en"`` key, a row holding ``"en"`` (a case of ``parametrize``) and, in a function told the
reader's ``language``, a text with words that is not keyed to another language. An hour kept as data is let through:
an instant («2027-01-08T10:00:00»), a bare hour in a function told the language (``"start": "10:00"``) and the first
end of a range whose last end says the AM or PM («2:00 – 3:00 PM»). A docstring tells about the test; it is not what
the test expects. The hours of the Hub's own sentences and translations are judged by
``tests/test_guardrails_clock_in_sentences.py`` and ``tests/test_guardrails_clock_in_translations.py``.
"""

import ast
import re
from collections.abc import Iterator

from django.conf import settings
from test_guardrails import HUB_DIR, suite_files

#: What an f-string puts between its words (``f"8:00{NARROW}AM"``), read as a gap.
GAP = "\x00"
SPACE = f"[ \u2009\u202f\u00a0{GAP}]"
MERIDIEM = rf"{SPACE}?[AaPp]\.?[Mm]\b"
HOUR_24 = re.compile(
    rf"(?<![\w:./+-])(?:[01]?\d|2[0-3]):[0-5]\d(?![\d:])(?!{MERIDIEM})(?!{SPACE}*[–-]{SPACE}*\d{{1,2}}:\d\d{MERIDIEM})"
)
WORDS = re.compile(r"[^\W\d_]{2,}")
OTHER_LANGUAGES = frozenset(code for code, _name in settings.LANGUAGES) - {"en"}
ENGLISH = frozenset({"en"})

Text = ast.Constant | ast.JoinedStr


def _constant(node: ast.AST | None) -> object:
    return node.value if isinstance(node, ast.Constant) else None


def _keyed(node: ast.AST, languages: frozenset[str]) -> bool:
    """``node`` is a row holding one of ``languages``: ``("es", "…")``."""
    return isinstance(node, ast.Tuple | ast.List) and any(_constant(each) in languages for each in node.elts)


def texts(node: ast.AST, others: frozenset[str] = frozenset()) -> Iterator[Text]:
    """Each text inside ``node``, but for the keys of a dict and what is keyed to one of ``others``."""
    if isinstance(node, ast.JoinedStr) or isinstance(_constant(node), str):
        yield node
    elif isinstance(node, ast.Dict):
        for key, value in zip(node.keys, node.values, strict=True):
            if _constant(key) not in others:
                yield from texts(value, others)
    elif not _keyed(node, others):
        for child in ast.iter_child_nodes(node):
            yield from texts(child, others)


def _told_the_language(node: ast.AST) -> bool:
    if not isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef):
        return False
    told = node.args.posonlyargs + node.args.args + node.args.kwonlyargs
    return "language" in {each.arg for each in told}


def _statements(function: ast.FunctionDef | ast.AsyncFunctionDef) -> list[ast.stmt]:
    """``function``'s statements but for its docstring."""
    return function.body[1:] if ast.get_docstring(function, clean=False) is not None else function.body


def english_texts(tree: ast.AST) -> Iterator[tuple[Text, bool]]:
    """Each text of ``tree`` a reader in English reads, and whether it is keyed to English (where a bare hour counts
    too) or only said in a function told the ``language`` (where only a text with words does)."""
    for node in ast.walk(tree):
        if isinstance(node, ast.Dict):
            keyed = (value for key, value in zip(node.keys, node.values, strict=True) if _constant(key) == "en")
            yield from ((text, True) for value in keyed for text in texts(value))
        elif _keyed(node, ENGLISH):
            yield from ((text, True) for text in texts(node))
        elif _told_the_language(node):
            yield from ((text, False) for each in _statements(node) for text in texts(each, OTHER_LANGUAGES))


def _said(text: Text) -> str:
    if isinstance(text, ast.Constant):
        return text.value
    return "".join(part.value if isinstance(part, ast.Constant) else GAP for part in text.values)


def english_hours_by_hand(source: str) -> list[tuple[int, str]]:
    """The line and the text of each English text of the test module ``source`` that writes an hour in 24 hours."""
    found = {}
    for text, keyed in english_texts(ast.parse(source)):
        said = _said(text)
        if HOUR_24.search(said) and (keyed or WORDS.search(said)):
            found[(text.lineno, text.col_offset)] = said.replace(GAP, "{…}")
    return [(line, said) for (line, _), said in sorted(found.items())]


def test_the_check_catches_an_english_hour_written_in_24_hours():
    shared = 'def said(till, language="es"):\n    return f"Lucía Pérez · {day(till, language)} · 10:00 · Ana López"\n'
    keyed = 'SAID = {"es": "Cita a las 20:00", "en": "Appointment at 20:00"}\n'
    bare = 'HOUR = {"en": {"eight": "8:00", "three": "15:00"}}\n'
    case = 'CASES = [("es", "26 nov 2026, 14:00"), ("en", f"Nov 26, 2026, {THIN}14:00")]\n'
    range_of_24 = 'def line(language):\n    return {"en": "Open 12:00–23:30", "es": "Abierto 12:00–23:30"}[language]\n'
    told_by_name = 'def said(till, *, language):\n    return f"{day(till, language)} · 10:00 · Ana López"\n'
    assert english_hours_by_hand(shared) == [(2, "Lucía Pérez · {…} · 10:00 · Ana López")]
    assert english_hours_by_hand(told_by_name) == [(2, "{…} · 10:00 · Ana López")]
    assert english_hours_by_hand(keyed) == [(1, "Appointment at 20:00")]
    assert english_hours_by_hand(bare) == [(1, "8:00"), (1, "15:00")]
    assert english_hours_by_hand(case) == [(1, "Nov 26, 2026, {…}14:00")]
    assert english_hours_by_hand(range_of_24) == [(2, "Open 12:00–23:30")]


def test_the_check_lets_through_an_english_hour_in_12_hours_spanish_and_hours_kept_as_data():
    twelve = 'SAID = {"en": {"eight": f"8:00{NARROW}AM", "14:00": "2:00\\u202fPM", "noon": "12:00 pm"}}\n'
    a_range = 'CASES = [("en", f"2:00{THIN}–{THIN}3:00{NARROW}PM"), ("en", "9:00 – 11:30\\u202fAM")]\n'
    spanish = 'def said(language):\n    return {"es": "Lunes · 10:00", "en": "Monday · 10:00\\u202fAM"}[language]\n'
    case = 'CASES = [("es", "Lucía Pérez · 10:00"), ("en", "Lucía Pérez · 10:00\\u202fAM")]\n'
    instant = 'CASES = [("en", "Sent at 2027-01-08T10:00:00+01:00")]\n'
    data = 'def booked(language):\n    return run({"start": "2027-01-08T10:00:00", "open_time": "09:00", "at": "10:00"})\n'
    told = 'def said(language):\n    """Lucía booked at 10:00."""\n    return time_text(dt.time(10), language=language)\n'
    untold = 'def test_paper():\n    assert paper_time(at) == "Ticket · 15:41"\n'
    for source in (twelve, a_range, spanish, case, instant, data, told, untold):
        assert english_hours_by_hand(source) == [], source


def test_no_test_of_the_hub_expects_an_english_hour_in_24_hours():
    offenses = [
        f"{path}:{line}: {said}"
        for path in suite_files(HUB_DIR)
        for line, said in english_hours_by_hand((HUB_DIR / path).read_text(encoding="utf-8"))
    ]
    assert offenses == [], (
        "an English hour is written in 12 hours, as the screens do («10:00\\u202fAM»), or taken from "
        "base.business.time_text:\n" + "\n".join(offenses)
    )
