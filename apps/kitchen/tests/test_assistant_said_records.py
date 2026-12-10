"""hub#3355: a write of Kitchen that takes a ticket or a station by the words a person said shows on its card the one it
found, never only those words. «Delete the ticket I made by hand for ZZA-Barra» showed «Ticket: ZZA-Barra» and the yes
deleted «ZZA-Barra a mano · #0023». Said by words, the card reads the ticket and the station as the write will find them
(``names("kitchen.ticket.get", by="ticket")``, ``names("kitchen.station.get", by="station")``) and the write checks
them with that read before any card: a name several fit, or none, draws no card and the model asks which one; and the
yes holds only for what the card showed (KITCHEN-F02, KITCHEN-F03, KITCHEN-F04, KITCHEN-F11, KITCHEN-F12,
KITCHEN-F14, KITCHEN-F21 to KITCHEN-F24, BASE-F97).
"""

import pytest

from apps.kitchen.models.stations import Station
from apps.kitchen.models.tickets import Ticket
from apps.kitchen.tests.conftest import HUB_DB, ctx_for, make_station, run
from apps.kitchen.tests.test_apps import CHECKED
from apps.kitchen.tests.test_assistant_card_records import fields_of, words
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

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


@pytest.mark.parametrize("write", sorted(ON_A_TICKET))
def test_words_several_tickets_fit_draw_no_card_and_the_model_hears_it(write):
    by_hand("ZZA-Barra a mano")
    by_hand("ZZA-Barra de fuera")
    plan = turn_as(ctx_for(language="es"), call(write, a_ticket(write, "ZZA-Barra")))
    no_card_but_the_model_hears(plan, "kitchen.ticket_ambiguous")


@pytest.mark.parametrize("write", sorted(ON_A_TICKET))
def test_words_no_ticket_fits_draw_no_card(write):
    by_hand("ZZA-Barra a mano")
    plan = turn_as(ctx_for(language="es"), call(write, a_ticket(write, "Terraza")))
    no_card_but_the_model_hears(plan, "kitchen.ticket_not_found")


def test_the_yes_deletes_nothing_when_another_ticket_fits_the_words_better_before_it():
    """«ZZA-Barra» showed «ZZA-Barra a mano · #0001»; before the yes somebody makes one for «ZZA-Barra» itself (the same
    label wins over one that holds it): the yes deletes neither, and the card it shows now names the new one."""
    first = by_hand("ZZA-Barra a mano")
    made = []
    done = yes_to_its_card(
        ctx_for(language="es"), "kitchen.ticket.delete", {"ticket": "ZZA-Barra"},
        meanwhile=lambda: made.append(by_hand("ZZA-Barra")),
    )
    assert done["executed"] == []
    assert [(field["name"], field["value"]) for field in done["confirm"]["fields"]] == [("ticket", heading(made[0]))]
    assert Ticket.objects.filter(pk__in=[first.pk, made[0].pk], is_deleted=False).count() == 2


def test_the_yes_deletes_the_ticket_its_card_showed():
    """Positive control: nothing changed between the card and the yes."""
    ticket = by_hand("ZZA-Barra a mano")
    done = yes_to_its_card(ctx_for(language="es"), "kitchen.ticket.delete", {"ticket": "ZZA-Barra"})
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert Ticket.objects.get(pk=ticket.pk).is_deleted


# ── A station said by its name ────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("write", sorted(ON_A_STATION))
def test_a_station_said_by_words_is_shown_as_the_station_it_finds(write):
    make_station("ZZA-Barra y cafés")
    make_station("Plancha")
    for language in ("es", "en"):
        field = fields_of(write, a_station(write, "barra"), language, ctx_for(language=language))["station"]
        assert (field["value"], field["label"]) == ("ZZA-Barra y cafés", words(language)["station"]), (write, language)


@pytest.mark.parametrize("write", sorted(ON_A_STATION))
def test_words_several_stations_fit_draw_no_card_and_the_model_hears_it(write):
    make_station("ZZA-Barra y cafés")
    make_station("ZZA-Barra de fuera")
    plan = turn_as(ctx_for(language="es"), call(write, a_station(write, "barra")))
    no_card_but_the_model_hears(plan, "kitchen.station_ambiguous")


@pytest.mark.parametrize("write", sorted(ON_A_STATION))
def test_words_no_station_fits_draw_no_card(write):
    make_station("Plancha")
    plan = turn_as(ctx_for(language="es"), call(write, a_station(write, "barra")))
    no_card_but_the_model_hears(plan, "kitchen.station_not_found")


def test_the_yes_deletes_no_station_when_another_fits_the_name_better_before_it():
    first = make_station("ZZA-Barra y cafés")
    made = []
    done = yes_to_its_card(
        ctx_for(language="es"), "kitchen.station.delete", {"station": "barra"},
        meanwhile=lambda: made.append(make_station("Barra")),
    )
    assert done["executed"] == []
    assert [(field["name"], field["value"]) for field in done["confirm"]["fields"]] == [("station", "Barra")]
    assert Station.objects.filter(pk__in=[first.pk, made[0].pk], is_deleted=False).count() == 2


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


@pytest.mark.parametrize("write", IN_A_SCOPE)
def test_without_a_station_the_card_comes_up_with_no_station(write):
    """Every dish of the ticket, whatever its station: the card names the ticket alone."""
    ticket = by_hand("ZZA-Barra a mano")
    plan = turn_as(ctx_for(language="es"), call(write, {"ticket": "ZZA-Barra"}))
    assert [(field["name"], field["value"]) for field in plan["confirm"]["fields"]] == [("ticket", heading(ticket))]


@pytest.mark.parametrize("write", IN_A_SCOPE)
def test_words_several_stations_of_the_dishes_fit_draw_no_card_and_the_model_hears_it(write):
    by_hand("ZZA-Barra a mano")
    make_station("ZZA-Barra y cafés")
    make_station("ZZA-Barra de fuera")
    plan = turn_as(ctx_for(language="es"), call(write, in_scope("barra")))
    no_card_but_the_model_hears(plan, "kitchen.station_ambiguous")


@pytest.mark.parametrize("write", IN_A_SCOPE)
def test_words_no_station_of_the_dishes_fits_draw_no_card(write):
    by_hand("ZZA-Barra a mano")
    make_station("Plancha")
    plan = turn_as(ctx_for(language="es"), call(write, in_scope("barra")))
    no_card_but_the_model_hears(plan, "kitchen.station_not_found")


def test_the_yes_marks_nothing_when_another_station_fits_the_words_better_before_it():
    """«barra» showed «ZZA-Barra y cafés»; somebody creates «Barra» before the yes: no dish is marked, and the card it
    shows now says «Barra»."""
    ticket = by_hand("ZZA-Barra a mano")
    make_station("ZZA-Barra y cafés")
    done = yes_to_its_card(
        ctx_for(language="es"), "kitchen.item.bump", in_scope("barra"), meanwhile=lambda: make_station("Barra")
    )
    assert done["executed"] == []
    assert dict((field["name"], field["value"]) for field in done["confirm"]["fields"])["station"] == "Barra"
    assert set(ticket.items.values_list("status", flat=True)) == {"pending"}
