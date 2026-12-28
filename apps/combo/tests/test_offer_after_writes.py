"""What each write of a menu's courses and choices answers about its menu (COMBO-F02, F05, F06, BASE-F97): whether the
till offers it now and why not, as ``combo.combo.get`` says it. The assistant sets a menu up card by card and tells how
it is left from the last answer, not from the first, when the menu was still empty."""

import json

from live.assistant import run_tool
from live.operations import get

from .conftest import (
    DRINK, FOOD, HUB_DB, ctx_for, make_combo, make_group, make_option, make_product, menu_of_the_day, run,
)

pytestmark = HUB_DB


def said(name: str, data: dict) -> dict:
    """What the model hears of ``name`` run with ``data``."""
    outcome = run_tool(ctx_for(), get(name), json.dumps(data))
    assert outcome.outcome == "ok", outcome.content
    return json.loads(outcome.content)


def codes(menu: dict) -> list[str]:
    return [blocker["code"] for blocker in menu["blockers"]]


def left(name: str, data: dict, combo) -> list[str]:
    """Why the till does not offer ``combo`` as ``name`` answers it (empty: it does), the same ``combo.combo.get`` says,
    and its courses with the choices each offers, as that read counts them."""
    menu = run(name, data).menu_left
    read = run("combo.combo.get", {"id": combo.id})
    assert (menu.id, menu.name, menu.sellable, menu.blockers) == (read.id, read.name, read.sellable, read.blockers)
    on_offer = [(g.id, g.name, sum(o.status == "offered" for o in g.options)) for g in read.groups]
    assert [(g.id, g.name, g.choices_on_offer) for g in menu.groups] == on_offer
    assert menu.sellable is not bool(menu.blockers)
    return [blocker.code for blocker in menu.blockers]


def test_a_menu_set_up_card_by_card_is_said_on_the_till_after_the_last_one():
    flan, custard = make_product("Flan"), make_product("Custard")
    menu = said("combo.combo.create", {"name": "Tea", "price": 650, "tax_category_key": FOOD})
    assert (menu["sellable"], codes(menu)) == (False, ["combo.no_choices"])
    course = said("combo.group.create", {"combo": "Tea", "name": "Sweet"})
    assert (course["menu_left"]["sellable"], codes(course["menu_left"])) == (False, ["combo.no_choices"])
    choices = said("combo.option.bulk_create", {"group_id": course["id"], "product_ids": [str(flan.id), str(custard.id)]})
    assert choices["menu_left"] == {
        "id": menu["id"],
        "name": "Tea",
        "groups": [{"id": course["id"], "name": "Sweet", "choices_on_offer": 2}],
        "sellable": True,
        "blockers": [],
    }
    assert run("combo.combo.for_sale", {}).total == 1


def test_a_course_added_to_an_empty_menu_is_heard_in_it_with_no_choice_on_offer():
    """After a yes to the menu and to its course and a no to the choices, the last word the model has of the menu is the
    course's answer: it names the course, so the course is not told as missing."""
    said("combo.combo.create", {"name": "Tea", "price": 650, "tax_category_key": FOOD})
    course = said("combo.group.create", {"combo": "Tea", "name": "Sweet"})
    drink = said("combo.group.create", {"combo": "Tea", "name": "Drink", "min_choices": 0})
    assert drink["menu_left"]["groups"] == [
        {"id": course["id"], "name": "Sweet", "choices_on_offer": 0},
        {"id": drink["id"], "name": "Drink", "choices_on_offer": 0},
    ]


def test_a_menu_still_short_of_choices_is_said_off_the_till_with_the_course_it_lacks():
    make_product("Flan")
    menu = said("combo.combo.create", {"name": "Tea", "price": 650, "tax_category_key": FOOD})
    said("combo.group.create", {"combo": "Tea", "name": "Sweet"})
    drink = said("combo.group.create", {"combo": "Tea", "name": "Drink"})
    choice = said("combo.option.create", {"combo": "Tea", "group": "Sweet", "product": "Flan"})
    assert (choice["menu_left"]["id"], choice["menu_left"]["sellable"]) == (menu["id"], False)
    assert [(b["code"], b["group_id"]) for b in choice["menu_left"]["blockers"]] == [("combo.group_short", drink["id"])]
    assert run("combo.combo.for_sale", {}).total == 0


def test_one_choice_added_marked_sold_out_put_back_or_removed_says_how_its_menu_is_left():
    combo = make_combo("Tea")
    course = make_group(combo, "Sweet")
    make_product("Flan")
    option = run("combo.option.create", {"group_id": course.id, "product": "Flan"})
    assert option.menu_left.sellable is True
    assert left("combo.option.update", {"id": option.id, "is_available": False}, combo) == ["combo.no_choices"]
    assert left("combo.option.update", {"id": option.id, "is_available": True}, combo) == []
    assert left("combo.option.delete", {"id": option.id}, combo) == ["combo.no_choices"]


def test_a_course_added_changed_or_removed_says_how_its_menu_is_left():
    combo, *_ = menu_of_the_day()
    assert left("combo.group.create", {"combo_id": combo.id, "name": "Dessert"}, combo) == ["combo.group_short"]
    dessert = {"combo_id": combo.id, "group": "Dessert"}
    assert left("combo.group.update", {**dessert, "min_choices": 0}, combo) == []
    assert left("combo.group.update", {**dessert, "min_choices": 1}, combo) == ["combo.group_short"]
    assert left("combo.group.delete", dessert, combo) == []


def test_a_write_in_one_menu_says_nothing_of_another():
    menu_of_the_day()
    tea = make_combo("Tea")
    make_option(make_group(tea, "Sweet"), make_product("Flan"))
    make_product("Juice", tax=DRINK)
    course = make_group(tea, "Drink")
    assert left("combo.option.create", {"group_id": course.id, "product": "Juice"}, tea) == []
