"""The menu as the WhatsApp messages of whoever asks for it (WHATSAPP_INBOX-F44)."""

import pytest
from django.utils import translation

from apps.whatsapp_inbox.catalog_messages import MAX_CHARACTERS, MAX_MESSAGES, catalog_messages

SITE = "https://labrasa.erplora.com/"


def group(name: str, *items: tuple[str, str]) -> dict:
    return {"name": name, "items": [{"name": item, "price_label": price} for item, price in items]}


MENU = [
    group("Tapas", ("Croquetas", "8,50 €"), ("Tostada", "3,50 €")),
    group("Postres", ("Tarta de queso", "6,00 €")),
    group("", ("Pan", "")),
]


def test_each_category_is_a_message_with_its_names_and_prices_in_the_catalogs_order():
    with translation.override("es"):
        assert catalog_messages(MENU, "all", SITE) == [
            "*Tapas*\nCroquetas — 8,50 €\nTostada — 3,50 €",
            "*Postres*\nTarta de queso — 6,00 €",
            "*Otros*\nPan",
        ]


@pytest.mark.parametrize("wanted", ["Postres", " postres \nall", "POSTRÉS"])
def test_only_the_part_they_ask_for_goes(wanted):
    assert catalog_messages(MENU, wanted, SITE) == ["*Postres*\nTarta de queso — 6,00 €"]


@pytest.mark.parametrize("wanted", ["Desserts", "none", "", "Nada\n"])
def test_what_names_no_part_of_it_sends_nothing(wanted):
    assert catalog_messages(MENU, wanted, SITE) == []


def test_a_category_longer_than_a_message_goes_on_in_the_next_with_no_line_cut():
    lines = [(f"Plato número {number} de la casa con su guarnición", "12,00 €") for number in range(100)]
    first, second = catalog_messages([group("Carta", *lines)], "all", SITE)

    assert max(len(first), len(second)) <= MAX_CHARACTERS
    assert f"{first}\n{second}".splitlines() == ["*Carta*", *(f"{name} — {price}" for name, price in lines)]


def test_too_many_categories_ask_which_one_and_that_one_then_goes():
    menu = [group(f"Parte {number}", ("Plato", "1,00 €")) for number in range(MAX_MESSAGES + 1)]
    with translation.override("es"):
        [asked] = catalog_messages(menu, "all", SITE)

    assert asked.splitlines()[0] == "Es larga para mandártela entera por aquí. ¿Qué parte quieres ver?"
    assert asked.splitlines()[1:] == [*(f"- Parte {number}" for number in range(MAX_MESSAGES + 1)), SITE]
    assert catalog_messages(menu, "Parte 7", SITE) == ["*Parte 7*\nPlato — 1,00 €"]


def test_the_most_messages_that_fit_go_whole():
    menu = [group(f"Parte {number}", ("Plato", "1,00 €")) for number in range(MAX_MESSAGES)]
    assert len(catalog_messages(menu, "all", "")) == MAX_MESSAGES


def test_without_a_catalog_there_is_nothing_to_send():
    assert catalog_messages([], "all", SITE) == []
