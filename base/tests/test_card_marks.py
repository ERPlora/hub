"""How the card of a write says a datum as its screen does: as the write takes it, a value that means there is no
limit, and a price per its unit of sale."""

import pytest
from live.operations import get

from base import assistant
from base.tenancy.tests.business import HUB_DB, in_business_a

__all__ = ["in_business_a"]


def shown(card: dict, name: str) -> dict:
    return next(field for field in card["fields"] if field["name"] == name)


# ── The data as the write takes them ──────────────────────────────────────────────────────────────────────────────────


@HUB_DB
@pytest.mark.parametrize("sent", [300, "300", 300.0, " 300 "], ids=["a number", "a text", "with decimals", "padded"])
def test_a_supplement_the_model_sends_as_a_text_is_said_as_money(sent):
    """A menu's supplement of 3 € reached the card as «Suplemento: 300»: the model sent the figure as a text, the write
    took it as 300 cents and the card painted what was sent. It paints what the write takes, as money."""
    card = assistant.cards.card(get("combo.option.create"), {"group": "Segundo", "price_delta": sent}, "es")
    assert shown(card, "price_delta") | {"label": ""} == {"name": "price_delta", "label": "", "kind": "money", "value": 300}


@HUB_DB
def test_what_the_write_refuses_is_shown_as_sent():
    """A figure the write would refuse (a fraction of a cent) is no amount it takes: the card never rounds it into one."""
    card = assistant.cards.card(get("combo.option.create"), {"group": "Segundo", "price_delta": "3.50"}, "es")
    assert (shown(card, "price_delta")["kind"], shown(card, "price_delta")["value"]) == ("text", "3.50")


@HUB_DB
def test_a_datum_is_taken_by_the_rules_of_its_field():
    """The write takes each datum by its field's own rules, and the card says it so: the code of a series written «a»
    is saved, and said, «A»."""
    card = assistant.cards.card(get("invoice.series.create"), {"code": "a"}, "es")
    assert shown(card, "code")["value"] == "A"


@HUB_DB
def test_an_amount_inside_a_line_sent_as_a_text_is_money_too():
    """The same inside a list of lines: the card writes each amount as one on top."""
    lines = [{"description": "Menú de cumpleaños", "quantity": "1", "unit_price": "68182", "tax_rate": "10"}]
    card = assistant.cards.card(get("invoice.invoice.create"), {"lines": lines}, "es")
    assert shown(card, "lines")["value"][0]["unit_price"] == {"kind": "money", "value": 68182}


# ── A value that means there is no limit ─────────────────────────────────────────────────────────────────────────────


@HUB_DB
@pytest.mark.parametrize(("language", "words"), [("es", "Sin límite"), ("en", "No limit")])
def test_a_maximum_of_zero_says_there_is_no_limit(language, words):
    """An optional group of extras with «Máximo de elecciones: 0» read as «none may be chosen»: its 0 means no limit, as
    its screen says it."""
    card = assistant.cards.card(get("modifier.group.create"), {"name": "Extras", "max_choices": 0}, language)
    assert shown(card, "max_choices")["value"] == words
    assert shown(card, "max_choices")["choice"] is True


@HUB_DB
def test_any_other_maximum_is_said_as_a_figure():
    card = assistant.cards.card(get("modifier.group.create"), {"name": "Extras", "min_choices": 0, "max_choices": 3}, "es")
    assert (shown(card, "min_choices")["value"], shown(card, "max_choices")["value"]) == (0, 3)


# ── A price per its unit of sale ─────────────────────────────────────────────────────────────────────────────────────


@HUB_DB
@pytest.mark.parametrize(
    ("sent", "label"),
    [
        ({"pricing_unit": "kg"}, "Precio por kg"),
        ({"unit": "kg"}, "Precio por kg"),
        ({"unit": "kg", "pricing_unit": "g", "price_quantity": "100"}, "Precio por 100 g"),
        ({"pricing_unit": "l", "price_quantity": 0.5}, "Precio por 0,5 l"),
        ({"unit": "ud", "price_quantity": "100"}, "Precio por 100 ud"),
    ],
    ids=["its pricing unit", "its unit", "per 100 g", "per half a litre", "per 100 units"],
)
def test_a_price_by_weight_says_its_unit(sent, label):
    """Prawns sold by the kilo at 45 € reached the card as «Precio: 45,00 €»: it says the unit the price is for, as the
    till writes it («45,00 € / kg»), in the person's language."""
    card = assistant.cards.card(get("inventory.product.create"), {"name": "Gambas", "price": 4500, **sent}, "es")
    assert shown(card, "price") == {"name": "price", "label": label, "kind": "money", "value": 4500, "titled": True}


@HUB_DB
def test_a_price_by_weight_says_its_unit_in_english():
    card = assistant.cards.card(get("inventory.product.create"), {"name": "Prawns", "price": 4500, "unit": "kg"}, "en")
    assert shown(card, "price")["label"] == "Price per kg"


@HUB_DB
@pytest.mark.parametrize("sent", [{}, {"unit": "ud"}, {"pricing_unit": "ud", "price_quantity": "1"}])
def test_a_price_by_the_unit_is_said_alone(sent):
    """By the unit, a price says nothing more, as the till writes «1,50 €»: the screen names it as its own."""
    card = assistant.cards.card(get("inventory.product.create"), {"name": "Café", "price": 150, **sent}, "es")
    assert "titled" not in shown(card, "price")


# ── A figure with decimals, as the person's language writes it ───────────────────────────────────────────────────────


@HUB_DB
@pytest.mark.parametrize(
    ("operation", "datum", "sent", "language", "said"),
    [
        ("tax.rule.create", "rate_pct", "5.2", "es", "5,2"),
        ("tax.rule.create", "rate_pct", "5.2", "en", "5.2"),
        ("sale.order.add_line", "quantity", "0.5", "es", "0,5"),
        ("sale.order.add_line", "quantity", "2.000", "es", "2"),
        ("inventory.stock.count", "stock", "1500.250", "es", "1.500,25"),
        ("inventory.stock.count", "stock", "1500.250", "en", "1,500.25"),
        ("attendance.settings.update", "workplace_lat", 40.4168, "es", "40,4168"),
    ],
    ids=["a rate", "a rate in English", "half a kilo", "a whole quantity", "thousands", "thousands in English", "a float"],
)
def test_a_figure_with_decimals_is_written_as_the_persons_language_writes_it(operation, datum, sent, language, said):
    """An equivalence surcharge of 5,2 % reached the card as «Tipo (%): 5.2», with the point of English, and half a kilo
    of prawns as «Cantidad: 0.5»: a figure is written as the screens write it in the person's language, without the
    zeros it does not need, and named even first, since it says nothing of which datum it is."""
    card = assistant.cards.card(get(operation), {datum: sent}, language)
    assert (shown(card, datum)["kind"], shown(card, datum)["value"], shown(card, datum)["choice"]) == ("text", said, True)


@HUB_DB
def test_a_text_that_looks_like_a_figure_is_said_as_sent():
    """A phone number or a postal code is a text, not a figure: never regrouped as one."""
    card = assistant.cards.card(get("staff.member.create"), {"first_name": "Ana", "phone": "600000201"}, "es")
    assert shown(card, "phone")["value"] == "600000201"
    assert "choice" not in shown(card, "phone")


@HUB_DB
def test_a_figure_the_write_refuses_is_said_as_sent():
    card = assistant.cards.card(get("sale.order.add_line"), {"quantity": "medio"}, "es")
    assert shown(card, "quantity")["value"] == "medio"
    assert "choice" not in shown(card, "quantity")


# ── A colour, beside its swatch ───────────────────────────────────────────────────────────────────────────────────────


@HUB_DB
@pytest.mark.parametrize("sent", ["#800080", "#16a34a"])
def test_a_colour_is_marked_so_the_card_paints_its_swatch_beside_it(sent):
    """«Color: #800080» told the owner nothing of purple: the form writes the code beside its swatch, and the card
    marks the datum a colour (``colour``) so the chat paints it the same."""
    card = assistant.cards.card(get("staff.member.update"), {"member": "Ana", "color": sent}, "es")
    assert shown(card, "color") | {"label": ""} == {"name": "color", "label": "", "kind": "text", "value": sent, "colour": True}


@HUB_DB
def test_the_turn_hands_the_chat_the_mark_of_a_colour():
    """The chat paints the swatch only if the card it gets still says the datum is a colour."""
    from base.tests.test_services_assistant import call, turn

    member = {"first_name": "Ana", "last_name": "Martín", "color": "#800080"}
    drawn = turn(call("staff.member.create", member), permissions={"base.view_home", "staff.view_member", "staff.add_member"})
    fields = {field["name"]: field for field in drawn["confirm"]["fields"]}
    assert (fields["color"]["colour"], fields["first_name"]["colour"]) == (True, False)


@HUB_DB
@pytest.mark.parametrize("sent", ["morado", "#80008"])
def test_a_colour_the_write_refuses_has_no_swatch(sent):
    """What is no colour is said as sent, and the write refuses it: no swatch paints a colour nobody chose."""
    card = assistant.cards.card(get("staff.member.update"), {"member": "Ana", "color": sent}, "es")
    assert "colour" not in shown(card, "color")


# ── A figure that stands for nothing said ─────────────────────────────────────────────────────────────────────────────


HOLD = {"table": "12", "held_from": "2026-11-27T21:00:00+01:00", "held_until": "2026-11-27T23:00:00+01:00"}


@HUB_DB
def test_a_figure_that_means_nothing_was_said_is_left_out_as_a_datum_not_sent():
    """A table set aside «for 0 guests» is one for which nobody said how many: the card says nothing of them."""
    card = assistant.cards.card(get("table.hold.place"), {**HOLD, "party_size": 0}, "es")
    assert "party_size" not in [field["name"] for field in card["fields"]]


@HUB_DB
def test_any_other_figure_of_it_is_said():
    card = assistant.cards.card(get("table.hold.place"), {**HOLD, "party_size": 4}, "es")
    assert shown(card, "party_size")["value"] == 4
