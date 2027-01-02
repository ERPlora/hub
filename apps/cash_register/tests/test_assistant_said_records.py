"""A write of the cash register that takes a session or a drawer by the words a person said shows on its card the one
it found, never only those words: «abre la caja en la barra» says «Cajón: Barra». The card reads each of them as the
write will find it, and the write checks it with that same read before any card: words that fit no session or drawer,
or only part of the name of several, draw no card and the model asks which one; and the yes holds only for what the
card showed (hub#3364, CASH_REGISTER-F02, CASH_REGISTER-F03, CASH_REGISTER-F05, CASH_REGISTER-F06, CASH_REGISTER-F09,
CASH_REGISTER-F16, BASE-F97)."""

import pytest
from live.operations import get

from apps.cash_register.models import Register, Session
from apps.cash_register.tests.conftest import HUB_DB, ctx_for, open_session, run
from base import cards

pytestmark = HUB_DB

#: What each write on a session sends besides the session, as the model would.
ON_A_SESSION = {
    "cash_register.count.add": {"total": 12000},
    "cash_register.movement.add": {"type": "out", "amount": 500, "description": "Proveedor"},
    "cash_register.session.close": {"closing_balance": 12000},
}


@pytest.fixture
def till():
    """The drawers «Barra» and «Barra terraza», a shift of today closed at the bar and the one open there now."""
    bar = run("cash_register.register.create", {"name": "Barra"})
    run("cash_register.register.create", {"name": "Barra terraza"})
    closed = open_session(register_id=str(bar.id))
    run("cash_register.session.close", {"closing_balance": 10000})
    return {"closed": closed.number, "open": open_session(register_id=str(bar.id)).number}


def found_cases(shift: str, closed: str) -> list[tuple[str, dict, dict]]:
    """Each write with what a person says of its record, and what its card says of it: the one it finds."""
    return [
        ("cash_register.session.open", {"register_name": "barra", "opening_balance": 10000}, {"register_name": "Barra"}),
        ("cash_register.register.update", {"register_name": "barra", "name": "Patio"}, {"register_name": "Barra"}),
        *((write, {"session": shift, **besides}, {"session": shift}) for write, besides in ON_A_SESSION.items()),
        ("cash_register.session.print", {"session": closed}, {"session": closed}),
    ]


def card_of(write: str, arguments: dict, language: str) -> dict:
    card = cards.card(get(write), arguments, language, ctx_for(language=language))
    return {field["name"]: field["value"] for field in card["fields"]}


def test_what_is_said_by_words_is_shown_as_what_the_write_finds(till):
    """«barra» is «Barra»; a session, by its number: in Spanish and in English, never the words said."""
    for write, arguments, expected in found_cases(till["open"], till["closed"]):
        for language in ("es", "en"):
            said = card_of(write, arguments, language)
            assert {name: said.get(name) for name in expected} == expected, (write, language)


def test_beside_the_id_the_write_takes_the_card_names_the_record_once(till):
    """The write takes the session or the drawer by its id and leaves the words aside: the card names it by the id
    only, never the words beside it."""
    bar, shift = Register.objects.get(name="Barra"), Session.objects.get(number=till["open"])
    for write, arguments in (
        ("cash_register.session.open", {"register_id": str(bar.id), "register_name": "Patio"}),
        ("cash_register.register.update", {"register_id": str(bar.id), "register_name": "Patio", "name": "Terraza"}),
        ("cash_register.count.add", {"session_id": str(shift.id), "session": "S-991231-0042", "total": 12000}),
        ("cash_register.session.print", {"session_id": str(shift.id), "session": "S-991231-0042"}),
    ):
        said = card_of(write, arguments, "es")
        named = "register" if "register_id" in arguments else "session"
        assert (said.get(f"{named}_id"), f"{named}_name" in said or named in said) == (
            "Barra" if named == "register" else shift.number,
            False,
        ), write


