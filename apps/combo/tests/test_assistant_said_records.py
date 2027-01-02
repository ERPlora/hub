"""A write of Menus that takes the menu, a course, a choice or a product of Inventory by the words a person said shows on
its card the one it found, never only those words: «añade un postre al vegano» says «Menú: Menú vegano». The card reads
each of them as the write will find it, and the write checks it with that same read before any card: words several
fit, or none, draw no card and the model asks which one. Whoever builds menus gets that card without seeing them;
whoever only sees them gets no card and hears no record named (hub#3364, COMBO-F03, COMBO-F05, COMBO-F06, COMBO-F20,
BASE-F97)."""

import dataclasses

import pytest
from live.context import OperationContext
from live.operations import get

from apps.combo.models import ChoiceOption
from apps.combo.tests.conftest import HUB_DB, ctx_for, make_combo, make_group, make_option, make_product
from base import cards

pytestmark = HUB_DB


@pytest.fixture
def menu():
    """«Menú vegano», whose course «Postres caseros» offers «Flan de la casa»; «Menú infantil», which no word below
    fits; and the business's «Natillas caseras»."""
    vegan = make_combo("Menú vegano")
    make_option(make_group(vegan, "Postres caseros"), make_product("Flan de la casa"))
    make_combo("Menú infantil")
    return {"menu": vegan, "natillas": make_product("Natillas caseras")}


def cases(menu: dict) -> list[tuple[str, dict, dict]]:
    """Each write with what a person says of its records, and what its card says of each: the one it finds."""
    vegan = menu["menu"]
    in_the_course = {"combo": "vegano", "group": "postres"}
    course, choice = {"combo": "Menú vegano", "group": "Postres caseros"}, {"product": "Flan de la casa"}
    options = [str(option.id) for option in ChoiceOption.objects.filter(group__combo=vegan)]
    renewal = {"combo": "vegano", "courses": [{"group": "Postres caseros", "products": ["Flan de la casa"]}]}
    return [
        ("combo.combo.renew", renewal, {"combo": "Menú vegano"}),
        ("combo.group.create", {"combo": "vegano", "name": "Bebidas"}, {"combo": "Menú vegano"}),
        ("combo.group.update", {**in_the_course, "max_choices": 2}, course),
        ("combo.group.delete", in_the_course, course),
        ("combo.option.create", {**in_the_course, "product": "natillas"}, {**course, "product": "Natillas caseras"}),
        ("combo.option.bulk_create", {**in_the_course, "product_ids": [str(menu["natillas"].id)]}, course),
        ("combo.option.reorder", {**in_the_course, "option_ids": options}, course),
        ("combo.option.update", {**in_the_course, "product": "flan", "new_product": "natillas"},
         {**course, **choice, "new_product": "Natillas caseras"}),
        ("combo.option.delete", {**in_the_course, "product": "flan"}, {**course, **choice}),
    ]


def card_of(write: str, arguments: dict, person: OperationContext) -> dict:
    card = cards.card(get(write), arguments, person.language, person)
    return {field["name"]: field["value"] for field in card["fields"]}


def person(*permissions: str) -> OperationContext:
    return dataclasses.replace(ctx_for(permissions={"base.view_home", *permissions}), language="es")


def test_what_is_said_by_words_is_shown_as_what_the_write_finds(menu):
    """«vegano» is «Menú vegano», «postres» is «Postres caseros», «flan» is «Flan de la casa» and «natillas» is
    «Natillas caseras»: in Spanish and in English, never the words said."""
    for write, arguments, expected in cases(menu):
        for language in ("es", "en"):
            said = card_of(write, arguments, dataclasses.replace(ctx_for(), language=language))
            assert {name: said.get(name) for name in expected} == expected, (write, language)


#: What a person says that two menus or two products fit, for each write that takes it, and the refusal the model hears
#: instead of a card (adding a course and ordering choices: ``test_assistant_yes_for_its_card``).
SEVERAL = [
    ("combo.combo.renew", {"combo": "vegano", "courses": [{"group": "postres", "products": ["Flan de la casa"]}]},
     "combo.combo_ambiguous"),
    ("combo.option.update", {"combo": "Menú vegano", "product": "flan", "new_product": "natillas"},
     "inventory.product_ambiguous"),
]


#: What a person says that no menu, course or product fits, and the refusal the model hears.
NONE = [
    ("combo.group.create", {"combo": "brunch", "name": "Bebidas"}, "not_found"),
    ("combo.option.reorder", {"combo": "vegano", "group": "helados", "option_ids": []}, "not_found"),
    ("combo.option.update", {"combo": "vegano", "product": "flan", "new_product": "tarta"}, "invalid_field"),
]


