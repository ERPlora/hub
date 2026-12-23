"""What an app's WORKBOOK says its screens show while the app is off is what the platform paints.

An app that does not open is explained by one page of the platform (BASE-F26), the same for every app, so an app's
WORKBOOK quotes that page's heading, in Spanish and in its English translation, and its table of states cites the
flow. What a flow says when it fails is published to the customer, so there the heading goes without the id. The
heading is read from the platform's own texts: rewording it there points at every WORKBOOK left behind.
"""

import json
import re
from pathlib import Path

import pytest

from base.catalog.workbooks import WORKBOOK, WORKBOOK_EN

REPO = Path(__file__).resolve().parent.parent
FLOW = "BASE-F26"
#: By file: the language of its texts, and how its table of states names an app that is off.
FILES = {WORKBOOK: ("es", "App inactiva"), WORKBOOK_EN: ("en", "App inactive")}
#: A quote in either language's marks and the flow cited right after it.
CITED = re.compile(rf"[«\"]([^«»\"]*)[»\"] \({FLOW}\)")
#: A quote about the very app of the WORKBOOK; one with another app's name is an operation's refusal.
OWN = {
    "es": re.compile(r"«(Esta app no está (?:activa|disponible)[^«»]*)»"),
    "en": re.compile(r"[«\"](This app is not (?:active|available)[^«»\"]*)[»\"]"),
}


def heading(language: str) -> str:
    """The heading of the platform's page of an app that is off."""
    texts = json.loads((REPO / f"base/frontend/locale/{language}.json").read_text(encoding="utf-8"))
    return texts["base"]["appBlocked"]["missing"]["heading"]


def problems(text: str, language: str, row: str) -> list[str]:
    """What ``text``, a WORKBOOK in ``language``, says of an app that is off and the platform does not."""
    painted, flat = heading(language), " ".join(text.split())
    quotes = {*CITED.findall(flat), *OWN[language].findall(flat)} - {painted}
    found = [f"quotes «{quote}»" for quote in sorted(quotes)]
    found += [
        f"«{row}» does not cite {FLOW}" for line in text.splitlines() if line.startswith(f"| {row}") and FLOW not in line
    ]
    return found


def test_a_text_of_its_own_a_stale_quote_and_a_row_without_the_flow_are_named():
    good = f"| App inactiva | «{heading('es')}» ({FLOW}). |"
    assert problems(good, "es", "App inactiva") == []
    assert problems("con la app apagada, «Esta app no está activa en este\nnegocio»", "es", "App inactiva") == [
        "quotes «Esta app no está activa en este negocio»"
    ]
    assert problems(f"«Otro texto» ({FLOW})", "es", "App inactiva") == ["quotes «Otro texto»"]
    assert problems("| App inactiva | «Caja no está activa en este negocio.» |", "es", "App inactiva") == [
        f"«App inactiva» does not cite {FLOW}"
    ]


@pytest.mark.parametrize("name", FILES)
def test_every_app_says_of_itself_off_what_the_platform_paints(name):
    language, row = FILES[name]
    books = sorted((REPO / "apps").glob(f"*/{name}"))
    assert books
    found = {book.parent.name: problems(book.read_text(encoding="utf-8"), language, row) for book in books}
    assert {app: said for app, said in found.items() if said} == {}
