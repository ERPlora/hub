"""A WORKBOOK never sends its reader to «Mis apps» ("My apps") to turn an app on.

In Apps, «Mis apps» lists only what the business has on: an app that is off is in «Añadir apps» ("Add apps"), where
whoever runs the business turns it on. A line that says to turn an app on in «Mis apps», or that places an app that is
off there, sends the reader to a tab where the app is not: they search for it and read that no app matches.
"""

import re
from pathlib import Path

from base.catalog.workbooks import WORKBOOK, WORKBOOK_EN

REPO = Path(__file__).resolve().parent.parent

# What a verb takes before the place: an article, an app's name (bold, quoted or capitalised) or a pronoun. Only the
# words are read in any case: an app's name is the one that starts with a capital.
_ES_OBJECT = r"(?:\s+(?:(?i:el|la|los|las|una?|app|apps)|\*\*[^*]+\*\*|«[^«»]+»|[A-ZÁÉÍÓÚ]\w*))*"
_EN_OBJECT = r"(?:\s+(?:(?i:the|an?|app|apps|it|them)|\*\*[^*]+\*\*|\"[^\"]+\"|[A-Z]\w*))*"
# «activa» is also the adjective («una app activa»): only the verb takes an object after it.
_ES_TURN_ON = (
    r"(?<![«\w])(?i:enciend\w*|encender\w*|actíva\w+|activar\w*|activa(?=\s+(?:\*\*|«|el\b|la\b|las\b|los\b|una?\b)))(?![»\w])"
)
_EN_TURN_ON = r"\b(?i:(?:turn|switch)\w*\s+on|activat\w*|enabl\w*)"
_ES_MY_APPS = r"[Ee]n «Mis apps»"
_EN_MY_APPS = r"[Ii]n \"My apps\""

WRONG_PLACES = [
    re.compile(_ES_TURN_ON + _ES_OBJECT + r"\s+" + _ES_MY_APPS),
    re.compile(r"\b" + _ES_MY_APPS + r",\s+(?:[^.;:,«»\n]{0,30}\s)?(?:" + _ES_TURN_ON + r"|pulsa «Activar»)"),
    re.compile(r"(?<![«\w])(?i:apagad|desactivad)[ao]s?»?\s+" + _ES_MY_APPS),
    re.compile(_EN_TURN_ON + _EN_OBJECT + r"\s+" + _EN_MY_APPS),
    re.compile(r"\b(?i:turn|switch)\w*" + _EN_OBJECT + r"\s+on\s+" + _EN_MY_APPS),
    re.compile(r"\b" + _EN_MY_APPS + r",\s+(?:[^.;:,\"\n]{0,30}\s)?(?:" + _EN_TURN_ON + r"|taps? \"Turn on\")"),
    re.compile(r"\b(?i:with|is|are|stays?|left)" + _EN_OBJECT + r"\s+off\s+" + _EN_MY_APPS),
]

SAMPLE_WRONG = [
    "1. Encender el **Chat** en «Mis apps» (enciende también Clientes si no lo estaba): el chat queda abierto.",
    "1. En «Mis apps», enciende **Chat** (enciende también Clientes si no lo estaba).",
    "Sale: la página cerrada. Con la app apagada en «Mis apps», la página no existe.",
    "Actívala en «Mis apps» y vuelve aquí.",
    "Activa **Reservas** en «Mis apps».",
    "En «Mis apps», quien administra pulsa «Activar» en su fila.",
    '1. Turn on **Chat** in "My apps" (it also turns on Customers if it was not).',
    '1. In "My apps", turn on **Chat** (it also turns on Customers if it was not).',
    'Out: the closed page. With the app off in "My apps", the page does not exist.',
    'Turn it on in "My apps".',
]
SAMPLE_RIGHT = [
    "La app pasa a «Activa» al momento y sale en «Mis apps» y, sin recargar, en el menú.",
    "Su fila, en «Mis apps», dice «No se ha podido activar» y le ofrece «Reintentar» y «Desactivar».",
    "En «Mis apps», quien administra pulsa «Desactivar» en la fila de una app.",
    "Una app activa sale en «Mis apps».",
    "Al activar una app, sale en «Mis apps».",
    "Se enciende en «Añadir apps» y desde entonces sale en «Mis apps».",
    "1. En Apps › «Añadir apps», enciende **Chat**.",
    'The app becomes "Active" at once and shows in "My apps" and in the menu.',
    'In "My apps", whoever runs the business taps "Turn off" on the row of an app.',
    'Its row, in "My apps", says "Could not turn on" and offers "Retry" and "Turn off".',
    'Whoever runs the business turns it off in "My apps".',
    '1. In Apps › "Add apps", turn on **Chat**.',
]


def wrong_places(text: str) -> list[str]:
    """Each phrase of ``text`` that turns an app on in «Mis apps», or has one off there; a line break is a space."""
    flat = " ".join(text.split())
    return [match.group(0) for pattern in WRONG_PLACES for match in pattern.finditer(flat)]


def test_a_phrase_that_turns_an_app_on_in_my_apps_or_has_one_off_there_is_reported():
    assert [line for line in SAMPLE_WRONG if not wrong_places(line)] == []


def test_my_apps_where_an_app_on_shows_is_opened_or_is_turned_off_is_not():
    assert {line: wrong_places(line) for line in SAMPLE_RIGHT if wrong_places(line)} == {}


def test_a_phrase_cut_by_a_line_break_is_still_read_whole():
    assert wrong_places("1. Encender el **Chat** en\n   «Mis apps» (enciende también Clientes).") != []


def test_no_workbook_sends_its_reader_to_my_apps_to_turn_an_app_on():
    workbooks = [
        REPO / "base" / name for name in (WORKBOOK, WORKBOOK_EN)
    ] + sorted(path for name in (WORKBOOK, WORKBOOK_EN) for path in (REPO / "apps").glob(f"*/{name}"))
    problems = [
        f"{workbook.relative_to(REPO)}: «{phrase}»"
        for workbook in workbooks
        if workbook.exists()
        for phrase in wrong_places(workbook.read_text(encoding="utf-8"))
    ]

    assert len(workbooks) > 2
    assert not problems, (
        "«Mis apps» lists only the apps that are on: an app is turned on in Apps › «Añadir apps» "
        '("Add apps"). Say so:\n' + "\n".join(problems)
    )
