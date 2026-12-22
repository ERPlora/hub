"""In English the till names each thing with one word, as Spanish does.

A «comanda» was an «Order» on its line and a «Ticket» on the button beside it, a «tique» a «Receipt» and a «ticket», an
«invitación» a «Gift» and a «Comp». The Spanish text says which thing a sentence talks about, so it is what the English
is checked against: over every text of the app, the screens' catalogues and the server's.
"""

import json
import re
from collections import defaultdict
from collections.abc import Iterator
from pathlib import Path

from base.tests.po import po_messages

APP = Path(__file__).resolve().parent.parent
SCREENS = APP / "frontend" / "locale"
SERVER = APP / "locale" / "es" / "LC_MESSAGES" / "django.po"

#: What Spanish calls each thing, and the words English may call it with. A «cuenta» is a check, the bill once it is on
#: paper, and also the account somebody signs in with; an «invitación» is a comp for who serves and, for the customer,
#: «On the house».
WORDS = {
    r"comandas?": r"orders?",
    r"cuentas?": r"checks?|bills?|accounts?",
    r"tiques?": r"receipts?",
    r"invitación|invitaciones": r"comps?|on the house",
}
#: The sales figures keep the name the trade gives them: the average ticket, and the tickets it is the average of.
FIGURES = {"sale.sales.kpis.tickets", "sale.sales.kpis.avgTicket", "Today's tickets"}
#: The one label with two English words, each for its own thing: the check on screen and the bill on paper.
TWO_THINGS = {"Cuenta"}

type Texts = dict[str, tuple[str, str]]


def says(words: str, text: str) -> bool:
    return re.search(rf"\b(?:{words})\b", text, re.IGNORECASE) is not None


def misnamed(texts: Texts) -> list[str]:
    """The texts whose Spanish names a thing and whose English does not call it by its word."""
    return [
        f"{key}: {english!r} for {spanish!r}"
        for key, (english, spanish) in texts.items()
        if key not in FIGURES
        and any(says(thing, spanish) and not says(words, english) for thing, words in WORDS.items())
    ]


def named_twice(texts: Texts) -> list[str]:
    """The Spanish texts that English says in more than one way."""
    said = defaultdict(set)
    for english, spanish in texts.values():
        said[spanish].add(english)
    return [f"{spanish!r}: {sorted(ways)}" for spanish, ways in said.items() if len(ways) > 1 and spanish not in TWO_THINGS]


def flat(tree: dict, path: str = "") -> Iterator[tuple[str, str]]:
    for key, value in tree.items():
        if isinstance(value, dict):
            yield from flat(value, f"{path}{key}.")
        else:
            yield f"{path}{key}", value


def screen_texts() -> Texts:
    english, spanish = (dict(flat(json.loads((SCREENS / f"{language}.json").read_text("utf-8")))) for language in ("en", "es"))
    return {key: (text, spanish[key]) for key, text in english.items()}


def server_texts() -> Texts:
    """Each message of the catalogue, one per context, with every form of a plural one."""
    texts = {}
    for message in po_messages(SERVER):
        forms = zip(message.id, message.string, strict=True) if message.pluralizable else [(message.id, message.string)]
        for english, spanish in forms:
            texts[f"{message.context or ''} {english}".strip()] = (english, spanish)
    return texts


def test_the_check_catches_the_names_the_till_has_mixed():
    assert misnamed({"open": ("Tickets · {count}", "Comandas · {count}")})
    assert misnamed({"limit": ("This sale cannot be a ticket", "Esta venta no puede ser un tique")})
    assert misnamed({"parked": ("Allow parked tickets", "Permitir aparcar cuentas")})
    assert misnamed({"badge": ("Gift", "Invitación")})
    assert named_twice({"badge": ("Gift", "Invitación"), "reason": ("Comp", "Invitación")})


def test_the_check_lets_one_word_per_thing_through():
    texts = {"open": ("Orders · {count}", "Comandas · {count}"), "line": ("Order {n}", "Comanda {n}")}
    assert misnamed(texts) == []
    assert named_twice(texts) == []


def test_every_screen_text_calls_each_thing_by_its_word():
    texts = screen_texts()
    assert misnamed(texts) == []
    assert named_twice(texts) == []


def test_every_server_text_calls_each_thing_by_its_word():
    texts = server_texts()
    assert misnamed(texts) == []
    assert named_twice(texts) == []
