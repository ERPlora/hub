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
from base import assistant
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as
from base.tests.test_services_assistant import call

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


#: The names of what the words below find: whoever may not build menus never hears one.
FOUND_NAMES = ("Menú vegano", "Postres caseros", "Flan de la casa", "Natillas caseras")


def card_of(write: str, arguments: dict, person: OperationContext) -> dict:
    card = assistant.cards.card(get(write), arguments, person.language, person)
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


def test_whoever_builds_menus_without_seeing_them_gets_the_card_of_what_they_said(menu):
    """Building menus is all every write of Menus asks: the card comes, and names what it found."""
    builder = person("combo.manage")
    assert not builder.has("combo.view")  # positive control: they do not see the menus
    for write, arguments, expected in cases(menu):
        plan = turn_as(builder, call(write, arguments))
        assert (plan["confirm"] or {}).get("operation") == write, (write, plan["executed"])
        said = {field["name"]: field["value"] for field in plan["confirm"]["fields"]}
        assert {name: said.get(name) for name in expected} == expected, write


def test_whoever_may_do_everything_in_menus_but_build_them_gets_no_card_and_hears_no_record_named(menu):
    """Seeing the menus and their public page: the write is not theirs, so nothing is looked for and nothing named."""
    seer = person("combo.view", "combo.public")
    for write, arguments, _ in cases(menu):
        plan = turn_as(seer, call(write, arguments))
        refused = [(done["outcome"], done["code"]) for done in plan["executed"]]
        assert (plan["confirm"], refused) == (None, [("refused", "not_available")]), write
        heard = str(plan["append"])
        assert [name for name in FOUND_NAMES if name in heard] == [], write


#: What a person says that two menus, two courses or two products fit, for each write that takes it, and the refusal
#: the model hears instead of a card.
SEVERAL = [
    ("combo.group.create", {"combo": "vegano", "name": "Bebidas"}, "combo.combo_ambiguous"),
    ("combo.combo.renew", {"combo": "vegano", "courses": [{"group": "postres", "products": ["Flan de la casa"]}]},
     "combo.combo_ambiguous"),
    ("combo.option.reorder", {"combo": "vegano", "group": "postres", "option_ids": []}, "combo.combo_ambiguous"),
    ("combo.option.reorder", {"combo": "Menú vegano", "group": "postres", "option_ids": []}, "combo.group_ambiguous"),
    ("combo.option.update", {"combo": "Menú vegano", "group": "Postres caseros", "product": "flan",
                             "new_product": "natillas"}, "inventory.product_ambiguous"),
]


@pytest.mark.parametrize(("write", "arguments", "code"), SEVERAL, ids=[f"{w}-{c}" for w, _, c in SEVERAL])
def test_words_several_records_fit_draw_no_card_and_the_model_hears_it(menu, write, arguments, code):
    make_option(make_group(make_combo("Menú vegano sin gluten"), "Postres"), make_product("Flan"))
    make_group(menu["menu"], "Postres de temporada")
    make_product("Natillas de chocolate")
    option_ids = [str(option.id) for option in ChoiceOption.objects.filter(group__combo=menu["menu"])]
    asked = {**arguments, "option_ids": option_ids} if "option_ids" in arguments else arguments
    no_card_but_the_model_hears(turn_as(person("combo.manage"), call(write, asked)), code)


#: What a person says that no menu, course or product fits, and the refusal the model hears.
NONE = [
    ("combo.group.create", {"combo": "brunch", "name": "Bebidas"}, "not_found"),
    ("combo.option.reorder", {"combo": "vegano", "group": "helados", "option_ids": []}, "not_found"),
    ("combo.option.update", {"combo": "vegano", "product": "flan", "new_product": "tarta"}, "invalid_field"),
]


@pytest.mark.parametrize(("write", "arguments", "code"), NONE, ids=[f"{w}-{c}" for w, _, c in NONE])
def test_words_no_record_fits_draw_no_card(menu, write, arguments, code):
    option_ids = [str(option.id) for option in ChoiceOption.objects.filter(group__combo=menu["menu"])]
    asked = {**arguments, "option_ids": option_ids} if "option_ids" in arguments else arguments
    no_card_but_the_model_hears(turn_as(person("combo.manage"), call(write, asked)), code)
