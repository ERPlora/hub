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
import dataclasses
import json

import pytest

from apps.kitchen.models.routing import CategoryRoute, ProductRoute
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


@pytest.mark.parametrize("datum", sorted(TARGETS))
@pytest.mark.parametrize("write", sorted(ON_A_TARGET))
def test_words_beside_the_id_of_their_product_or_category_are_neither_read_nor_shown(catalogue, write, datum):
    """The route takes the record by its id and leaves the words aside: the card names it once, by the id."""
    arguments = {f"{datum}_id": str(catalogue[datum].id), datum: "tostada postres", **ON_A_TARGET[write]}
    fields = fields_of(write, arguments, "es", ctx_for(language="es"))
    assert datum not in fields
    assert fields[f"{datum}_id"]["value"] == TARGETS[datum][1]
    assert turn_as(ctx_for(language="es"), call(write, arguments))["confirm"]["operation"] == write


@pytest.mark.parametrize("datum", sorted(TARGETS))
def test_the_yes_beside_the_id_routes_its_record_though_the_words_beside_it_come_to_fit_another(
    catalogue, product, category, datum
):
    """Beside the id the words are never read, so nothing the route ignores holds the yes: another record that comes to
    fit those words better before it («Tost» for «tost», over «Tostada») changes nothing."""
    beside = {"product": "tost", "category": "post"}[datum]
    another = {"product": lambda: product("Tost", "TST"), "category": lambda: category("Post")}[datum]
    arguments = {f"{datum}_id": str(catalogue[datum].id), datum: beside, "station": "Plancha"}
    done = yes_to_its_card(ctx_for(language="es"), "kitchen.routing.set", arguments, meanwhile=another)
    assert [row["outcome"] for row in done["executed"]] == ["ok"]


@pytest.mark.parametrize("datum", sorted(TARGETS))
@pytest.mark.parametrize("write", sorted(ON_A_TARGET))
def test_words_several_products_or_categories_fit_draw_no_card_and_the_model_hears_it(
    catalogue, product, category, write, datum
):
    product("Café solo", "CAF-SOLO")
    category("Bebidas frías")
    plan = turn_as(ctx_for(language="es"), call(write, on_a_target(write, datum, TARGETS[datum][2])))
    no_card_but_the_model_hears(plan, f"kitchen.{datum}_ambiguous")


@pytest.mark.parametrize("datum", sorted(TARGETS))
@pytest.mark.parametrize("write", sorted(ON_A_TARGET))
def test_words_no_product_or_category_fits_draw_no_card(catalogue, write, datum):
    plan = turn_as(ctx_for(language="es"), call(write, on_a_target(write, datum, "Paella valenciana")))
    no_card_but_the_model_hears(plan, f"kitchen.{datum}_not_found")


def test_the_yes_routes_nothing_when_another_product_fits_the_words_better_before_it(catalogue, product):
    """«café» showed «Café con leche»; before the yes somebody creates «Café» (the same name wins over one that holds
    it): the yes routes neither, and the card it shows now names the new one."""
    made = []
    done = yes_to_its_card(
        ctx_for(language="es"), "kitchen.routing.set", {"product": "café", "station": "Plancha"},
        meanwhile=lambda: made.append(product("Café", "CAF")),
    )
    assert done["executed"] == []
    assert dict((field["name"], field["value"]) for field in done["confirm"]["fields"])["product"] == "Café"
    assert not ProductRoute.objects.exists()


def test_the_yes_routes_the_product_or_takes_away_the_category_its_card_showed(catalogue):
    """Positive control: nothing changed between the card and the yes."""
    routed = yes_to_its_card(ctx_for(language="es"), "kitchen.routing.set", {"product": "leche", "station": "Plancha"})
    assert [row["outcome"] for row in routed["executed"]] == ["ok"]
    assert ProductRoute.objects.get().product_id == catalogue["product"].id
    run("kitchen.routing.set", {"category_id": str(catalogue["category"].id), "station": "Plancha"})
    cleared = yes_to_its_card(ctx_for(language="es"), "kitchen.routing.clear", {"category": "calientes"})
    assert [row["outcome"] for row in cleared["executed"]] == ["ok"]
    assert not CategoryRoute.objects.exists()


# ── The dishes of a ticket made by hand ───────────────────────────────────────────────────────────────────────────────


def dishes_of(arguments: dict, ctx) -> dict:
    return fields_of("kitchen.ticket.create", arguments, ctx.language, ctx)["items"]


def test_each_dish_said_by_its_product_is_shown_as_the_product_it_finds(catalogue):
    """«leche» shows the dish as «Café con leche»; a dish in the cook's own words stays as written."""
    items = [{"product": "leche", "quantity": "2"}, {"name": "Tortilla de la casa"}]
    for language in ("es", "en"):
        field = dishes_of({"label": "Personal", "items": items}, ctx_for(language=language))
        assert field["value"] == [{"product": "Café con leche", "quantity": "2"}, {"name": "Tortilla de la casa"}]


def test_a_cook_who_makes_tickets_by_hand_sees_the_product_found(catalogue):
    """The card of a ticket by hand is the employee's too: the read of its dishes is theirs to run."""
    cook = ctx_for("hub_employee", language="es")
    assert dishes_of({"items": [{"product": "leche"}]}, cook)["value"] == [{"product": "Café con leche"}]
    plan = turn_as(cook, call("kitchen.ticket.create", {"items": [{"product": "leche"}]}))
    assert plan["confirm"]["operation"] == "kitchen.ticket.create"


def test_a_dish_whose_product_several_fit_or_none_does_draws_no_card(catalogue, product):
    product("Café solo", "CAF-SOLO")
    person = ctx_for(language="es")
    several = turn_as(person, call("kitchen.ticket.create", {"items": [{"name": "Tortilla"}, {"product": "café"}]}))
    no_card_but_the_model_hears(several, "kitchen.product_ambiguous")
    none = turn_as(person, call("kitchen.ticket.create", {"items": [{"product": "Paella valenciana"}]}))
    no_card_but_the_model_hears(none, "kitchen.product_not_found")


def test_the_yes_makes_no_ticket_when_another_product_fits_a_dish_better_before_it(catalogue, product):
    made = []
    done = yes_to_its_card(
        ctx_for(language="es"), "kitchen.ticket.create", {"label": "Personal", "items": [{"product": "café"}]},
        meanwhile=lambda: made.append(product("Café", "CAF")),
    )
    assert done["executed"] == []
    shown = dict((field["name"], field["value"]) for field in done["confirm"]["fields"])
    assert shown["items"] == [{"product": "Café"}]
    assert not Ticket.objects.filter(label="Personal").exists()


def test_the_yes_beside_the_id_of_a_dish_makes_the_ticket_though_the_words_beside_it_come_to_fit_another(
    catalogue, product
):
    """Beside a dish's product id its words are never read: another product that comes to fit them better before the
    yes («Tost» for «tost», over «Tostada») changes nothing."""
    dish = {"product_id": str(catalogue["product"].id), "product": "tost"}
    done = yes_to_its_card(
        ctx_for(language="es"), "kitchen.ticket.create", {"label": "Personal", "items": [dish]},
        meanwhile=lambda: product("Tost", "TST"),
    )
    assert [row["outcome"] for row in done["executed"]] == ["ok"]


def test_the_yes_makes_the_ticket_with_the_dish_its_card_showed(catalogue):
    """Positive control: nothing changed between the card and the yes."""
    asked = {"label": "Personal", "items": [{"product": "leche"}]}
    done = yes_to_its_card(ctx_for(language="es"), "kitchen.ticket.create", asked)
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    ticket = Ticket.objects.get(label="Personal")
    assert list(ticket.items.values_list("product_id", "name")) == [(catalogue["product"].id, "Café con leche")]


def test_whoever_may_route_or_make_tickets_by_hand_without_seeing_the_kitchen_has_the_card(catalogue):
    """A role of the business's own with every permission of the kitchen but seeing it: taking a route away and a ticket
    by hand still name the product found, since each read asks what its write asks."""
    ctx = ctx_for(language="es")
    blind = dataclasses.replace(ctx, permissions=frozenset(ctx.permissions - {"kitchen.view_ticket"}))
    cleared = turn_as(blind, call("kitchen.routing.clear", {"product": "leche"}))
    assert [(field["name"], field["value"]) for field in cleared["confirm"]["fields"]] == [("product", "Café con leche")]
    made = turn_as(blind, call("kitchen.ticket.create", {"items": [{"product": "leche"}]}))
    assert dict((field["name"], field["value"]) for field in made["confirm"]["fields"])["items"] == [
        {"product": "Café con leche"}
    ]


# ── Who may ask ───────────────────────────────────────────────────────────────────────────────────────────────────────

#: Each write that takes a product by its name, with what it is asked with.
ON_A_PRODUCT_SAID = {
    "kitchen.routing.clear": {"product": "leche"},
    "kitchen.routing.set": {"product": "leche", "station": "Plancha"},
    "kitchen.ticket.create": {"items": [{"product": "leche"}]},
}


@pytest.mark.parametrize(
    ("role", "write"),
    [("hub_accountant", write) for write in sorted(ON_A_PRODUCT_SAID)]
    + [("hub_employee", "kitchen.routing.clear"), ("hub_employee", "kitchen.routing.set")],
)
def test_whoever_may_not_do_the_write_gets_no_card_and_nothing_is_found_for_them(catalogue, role, write):
    """Kitchen asks nobody's approval: a person who may not do the write hears it is not theirs, before anything is
    looked for, and no card names a product for them."""
    plan = turn_as(ctx_for(role, language="es"), call(write, ON_A_PRODUCT_SAID[write]))
    assert (plan["confirm"], plan["pending"]) == (None, [])
    assert [(row["outcome"], row["code"]) for row in plan["executed"]] == [("refused", "not_available")]
    assert "Café con leche" not in json.dumps(plan, ensure_ascii=False)
