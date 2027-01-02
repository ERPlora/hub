"""hub#3355: a write of Kitchen that takes a ticket or a station by the words a person said shows on its card the one it
found, never only those words. «Delete the ticket I made by hand for ZZA-Barra» showed «Ticket: ZZA-Barra» and the yes
deleted «ZZA-Barra a mano · #0023». Said by words, the card reads the ticket and the station as the write will find them
(``names("kitchen.ticket.get", by="ticket")``, ``names("kitchen.station.get", by="station")``) and the write checks
them with that read before any card: a name several fit, or none, draws no card and the model asks which one; and the
yes holds only for what the card showed (KITCHEN-F02, KITCHEN-F03, KITCHEN-F04, KITCHEN-F11, KITCHEN-F12,
KITCHEN-F14, KITCHEN-F21 to KITCHEN-F24, BASE-F97).

hub#3364: the same for the product or the category of Inventory a route sends to a station or takes away, and for the
product of each dish of a ticket made by hand: «send the coffee to the bar» names «Café con leche», as the route will
find it (``kitchen.routing.product``, ``kitchen.routing.category``, ``kitchen.item.product``; the dishes, all of them,
``kitchen.ticket.products``), each read asking for the permission of its write.
"""


import pytest

from apps.kitchen.models.tickets import Ticket
from apps.kitchen.tests.conftest import HUB_DB, ctx_for, make_station, run
from apps.kitchen.tests.test_apps import CHECKED
from apps.kitchen.tests.test_assistant_card_records import fields_of, words

pytestmark = HUB_DB

#: The data of each write of Kitchen that takes a ticket, besides the ticket.
ON_A_TICKET = {
    "kitchen.item.bump": {},
    "kitchen.item.recall": {},
    "kitchen.ticket.cancel": {"reason": "Se repite"},
    "kitchen.ticket.delete": {},
    "kitchen.ticket.ready": {},
    "kitchen.ticket.recall": {},
    "kitchen.ticket.reprint": {},
    "kitchen.ticket.serve": {},
    "kitchen.ticket.set_rush": {"rush": True},
    "kitchen.ticket.start": {},
}
#: The data of each write of Kitchen that takes a station, besides the station.
ON_A_STATION = {
    "kitchen.routing.replace": {"category_ids": [], "product_ids": []},
    "kitchen.routing.set": {"category": "Bebidas"},
    "kitchen.station.delete": {},
    "kitchen.station.update": {"name": "Barra"},
}


def by_hand(label: str) -> Ticket:
    """A ticket made by hand for ``label``, as Comandas › «+» makes it."""
    made = run("kitchen.ticket.create", {"label": label, "items": [{"name": "ZZA-Bocadillo de tortilla"}]})
    return Ticket.objects.get(pk=made.id)


def heading(ticket: Ticket) -> str:
    return f"{ticket.label} · #{ticket.short_number}"


def a_ticket(write: str, said: str) -> dict:
    return {"ticket": said, **ON_A_TICKET[write]}


def a_station(write: str, said: str) -> dict:
    return {"station": said, **ON_A_STATION[write]}


def checked_first(write: str) -> str:
    """The read ``write`` checks its data with first: the ticket or the station it takes, before anything else of it."""
    declared = CHECKED[write]
    return declared if isinstance(declared, str) else declared[0]


def test_every_write_that_takes_a_ticket_or_a_station_by_words_is_here_and_checks_it_first():
    assert {write: checked_first(write) for write in ON_A_TICKET} == dict.fromkeys(ON_A_TICKET, "kitchen.ticket.get")
    assert {write: checked_first(write) for write in ON_A_STATION} == dict.fromkeys(ON_A_STATION, "kitchen.station.get")


# ── A ticket said by words ────────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("write", sorted(ON_A_TICKET))
def test_a_ticket_said_by_words_is_shown_as_the_ticket_it_finds(write):
    """The case of the issue: «ZZA-Barra» said, beside a station «ZZA-Barra y cafés»: the card says «Ticket: ZZA-Barra a
    mano · #0001», as the board heads it, never the words said."""
    ticket = by_hand("ZZA-Barra a mano")
    make_station("ZZA-Barra y cafés")
    for language in ("es", "en"):
        field = fields_of(write, a_ticket(write, "ZZA-Barra"), language, ctx_for(language=language))["ticket"]
        assert (field["value"], field["label"]) == (heading(ticket), words(language)["ticket"]), (write, language)


# ── A station said by its name ────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("write", sorted(ON_A_STATION))
def test_a_station_said_by_words_is_shown_as_the_station_it_finds(write):
    make_station("ZZA-Barra y cafés")
    make_station("Plancha")
    for language in ("es", "en"):
        field = fields_of(write, a_station(write, "barra"), language, ctx_for(language=language))["station"]
        assert (field["value"], field["label"]) == ("ZZA-Barra y cafés", words(language)["station"]), (write, language)


# ── The station the dishes of a ticket are marked in: its id, its name or «none» in one text ───────────────────────────

#: The writes on a ticket's dishes, limited to the ones of a station said in one text (its id, its name, or «none» for
#: the dishes with no station; KITCHEN-F11, KITCHEN-F12).
IN_A_SCOPE = ("kitchen.item.bump", "kitchen.item.recall")


def in_scope(said: str) -> dict:
    return {"ticket": "ZZA-Barra a mano", "station": said}


@pytest.mark.parametrize("write", IN_A_SCOPE)
def test_the_station_of_the_dishes_said_by_words_is_shown_as_the_station_it_finds(write):
    """«barra» beside a ticket «ZZA-Barra a mano»: «Station: ZZA-Barra y cafés», never «barra»."""
    by_hand("ZZA-Barra a mano")
    make_station("ZZA-Barra y cafés")
    make_station("Plancha")
    for language in ("es", "en"):
        field = fields_of(write, in_scope("barra"), language, ctx_for(language=language))["station"]
        assert (field["value"], field["label"]) == ("ZZA-Barra y cafés", words(language)["station"]), (write, language)


@pytest.mark.parametrize("write", IN_A_SCOPE)
def test_the_dishes_with_no_station_and_a_station_by_its_written_id_are_said_by_their_names(write):
    """«none» is the dishes with no station, said as the board's filter says it; an id written in the text is the
    station's name, never the id."""
    by_hand("ZZA-Barra a mano")
    station = make_station("ZZA-Barra y cafés")
    said = {
        language: (
            fields_of(write, in_scope("none"), language, ctx_for(language=language))["station"]["value"],
            fields_of(write, in_scope(str(station.id)), language, ctx_for(language=language))["station"]["value"],
        )
        for language in ("es", "en")
    }
    assert said == {"es": ("Sin estación", "ZZA-Barra y cafés"), "en": ("No station", "ZZA-Barra y cafés")}


# ── A product or a category of Inventory said by its name ─────────────────────────────────────────────────────────────

#: The data of each write of Kitchen that takes a product or a category of Inventory, besides it.
ON_A_TARGET = {
    "kitchen.routing.clear": {},
    "kitchen.routing.set": {"station": "Plancha"},
}
#: What each datum is said by, the product or the category those words fit, and words it shares with one more.
TARGETS = {
    "product": ("leche", "Café con leche", "café"),
    "category": ("calientes", "Bebidas calientes", "bebidas"),
}


@pytest.fixture
def catalogue(product, category):
    """A station, two products and two categories: the words of ``TARGETS`` fit one of each."""
    make_station("Plancha")
    return {
        "product": product("Café con leche", "CAF-LECHE"),
        "tostada": product("Tostada", "TOS"),
        "category": category("Bebidas calientes"),
        "postres": category("Postres"),
    }


def on_a_target(write: str, datum: str, said: str) -> dict:
    return {datum: said, **ON_A_TARGET[write]}


def test_every_write_that_takes_a_product_or_a_category_by_words_checks_them():
    assert {write: CHECKED[write][-2:] for write in ON_A_TARGET} == dict.fromkeys(
        ON_A_TARGET, ("kitchen.routing.product", "kitchen.routing.category")
    )


@pytest.mark.parametrize("datum", sorted(TARGETS))
@pytest.mark.parametrize("write", sorted(ON_A_TARGET))
def test_a_product_or_a_category_said_by_words_is_shown_as_the_one_it_finds(catalogue, write, datum):
    """«leche» shows «Producto: Café con leche», as the route will find it, never the words said."""
    said, name, _ = TARGETS[datum]
    for language in ("es", "en"):
        field = fields_of(write, on_a_target(write, datum, said), language, ctx_for(language=language))[datum]
        assert (field["value"], field["label"]) == (name, words(language)[datum]), (write, language)


# ── The dishes of a ticket made by hand ───────────────────────────────────────────────────────────────────────────────


def dishes_of(arguments: dict, ctx) -> dict:
    return fields_of("kitchen.ticket.create", arguments, ctx.language, ctx)["items"]


def test_each_dish_said_by_its_product_is_shown_as_the_product_it_finds(catalogue):
    """«leche» shows the dish as «Café con leche»; a dish in the cook's own words stays as written."""
    items = [{"product": "leche", "quantity": "2"}, {"name": "Tortilla de la casa"}]
    for language in ("es", "en"):
        field = dishes_of({"label": "Personal", "items": items}, ctx_for(language=language))
        assert field["value"] == [{"product": "Café con leche", "quantity": "2"}, {"name": "Tortilla de la casa"}]


# ── Who may ask ───────────────────────────────────────────────────────────────────────────────────────────────────────


