"""What changing a menu's dishes for those of a photo would do, read before the assistant's card (WORKBOOK COMBO-F20):
the card says, for each course of the photo, what comes in (and which of it is new to Inventory), what goes out and what
stays; and a dish that cannot be created, a name that fits several products or a course the menu lacks never reach a
card."""

import pytest
from django.utils import translation
from live.errors import Conflict, InvalidPayload
from live.operations import get

from apps.inventory.models import Product
from base import assistant

from .conftest import HUB_DB, ctx_for, make_combo, make_group, make_option, make_product, run
from .test_renew import today

pytestmark = HUB_DB

PHOTO = {
    "combo": "Menu of the day",
    "courses": [
        {"group": "Starters", "products": ["Gazpacho", "lentils"]},
        {"group": "Mains", "products": ["Beef steak"]},
    ],
}


def card(arguments: dict, language: str = "en") -> list[dict]:
    with translation.override(language):
        return assistant.cards.card(get("combo.combo.renew"), arguments, language, ctx_for())["fields"]


def test_the_card_says_course_by_course_what_comes_in_what_goes_out_and_what_stays():
    today()

    fields = card({**PHOTO, "price": 1450})

    assert [(field["label"], field["value"]) for field in fields] == [
        ("Menu", "Menu of the day"),
        ("Starters", ["Comes in: Gazpacho", "Stays: Lentils", "Stays: Salad (always on the menu)"]),
        ("Mains", ["Comes in: Beef steak", "Goes out: Hake", "Goes out: Chicken"]),
        ("New closed price", 1450),
    ]


def test_the_card_speaks_the_person_s_language():
    today()

    fields = card(PHOTO, "es")

    assert [field["value"] for field in fields[1:]] == [
        ["Entra: Gazpacho", "Se queda: Lentils", "Se queda: Salad (siempre en el menú)"],
        ["Entra: Beef steak", "Sale: Hake", "Sale: Chicken"],
    ]


def test_the_card_says_which_dishes_come_in_new_to_inventory():
    today()
    photo = {**PHOTO, "courses": [{"group": "Starters", "products": ["Gazpacho", "Cold almond soup", "lentils"]}]}

    english, spanish = card(photo)[1]["value"], card(photo, "es")[1]["value"]

    assert english == [
        "Comes in: Gazpacho", "Comes in: Cold almond soup (new in Inventory)", "Stays: Lentils",
        "Stays: Salad (always on the menu)",
    ]
    assert spanish == [
        "Entra: Gazpacho", "Entra: Cold almond soup (nuevo en Inventario)", "Se queda: Lentils",
        "Se queda: Salad (siempre en el menú)",
    ]


def test_a_dish_inventory_lacks_passes_the_check_and_is_not_created_before_the_yes():
    menu = today()

    checked = run("combo.combo.renew_check", {**PHOTO, "courses": [{"group": "Mains", "products": ["Squid"]}]})

    assert checked.id == menu.id
    assert not Product.objects.filter(name="Squid").exists()


def test_dishes_that_cannot_be_created_stop_the_card_and_are_said_together():
    today()

    with pytest.raises(InvalidPayload) as caught:
        run("combo.combo.renew_check", {**PHOTO, "courses": [{"group": "Mains", "products": ["Squid", "Beef steak", "Tuna"]}]},
            ctx_for(permissions={"combo.view", "combo.manage"}))

    assert (caught.value.code, caught.value.fields) == (
        "combo.dishes_not_found",
        {"courses": "These dishes are not in Inventory: Squid, Tuna. Create them first or say what they are called "
                    "there."},
    )


def test_a_name_that_fits_several_products_stops_the_card_and_asks_which():
    menu = make_combo("Menu of the day")
    make_group(menu, "Starters")
    make_product("Mixed salad")
    make_product("Caesar salad")

    with pytest.raises(Conflict) as caught:
        run("combo.combo.renew_check", {"combo": "Menu of the day", "courses": [{"group": "Starters",
                                                                                 "products": ["salad"]}]})

    assert caught.value.code == "inventory.product_ambiguous"


def test_the_card_is_checked_by_what_the_write_itself_reads():
    """The menu as the card names it, then every course and every dish of the photo."""
    assert get("combo.combo.renew").ai["check"] == ("combo.combo.find", "combo.combo.renew_check")


def test_a_course_said_with_its_menu_read_once_stays_the_one_the_card_showed():
    menu = make_combo("Menu of the day")
    course = make_group(menu, "Starters")
    make_option(course, make_product("Lentils"))
    make_product("Gazpacho")

    checked = run("combo.combo.renew_check", {"combo": "Menu of the day", "courses": [{"group": "starters",
                                                                                       "products": ["Gazpacho"]}]})

    assert (checked.id, [group.name for group in checked.groups]) == (menu.id, ["Starters"])


def test_a_card_drawn_for_dishes_its_check_refuses_keeps_the_model_s_data_for_its_check_to_refuse():
    today()

    fields = card({**PHOTO, "courses": [{"group": "Mains", "products": ["Beef stek"]}]})

    assert [field["name"] for field in fields] == ["combo", "courses"]


def test_a_dish_misread_by_little_is_refused_with_the_names_inventory_has_like_it():
    """«Chuleta» read where the blackboard says «Cinta»: the refusal says the product that is there, so the change is
    sent again with its name, or the person is asked about it, without looking through Inventory. «Squid», like no
    product there, is not asked about: the change sent again creates it."""
    menu = make_combo("Menu of the day")
    make_group(menu, "Mains")
    make_product("Cinta de lomo con patatas")
    make_product("1/4 Pollo a la brasa")
    make_product("Gazpacho")
    make_product("Chuleta de lomo con patata", is_active=False)

    with pytest.raises(InvalidPayload) as caught:
        run("combo.combo.renew_check", {"combo": "Menu of the day", "courses": [
            {"group": "Mains", "products": ["CHULETA de lomo con patatas", "Cuarto de pollo a la brasa", "Squid"]},
        ]})

    assert caught.value.message == (
        "These dishes are not in Inventory: CHULETA de lomo con patatas, Cuarto de pollo a la brasa. Create them first "
        "or say what they are called there. Similar names there: Cinta de lomo con patatas, 1/4 Pollo a la brasa."
    )
