"""What an order is refused for says which line it is about: on the customer's page under that line, with the option
that is gone by its id (the phone knows its name), and to whoever accepts it with the dish and the option by their names.
"""

import pytest
from django.utils import translation
from live.errors import Conflict

from apps.modifier.tests.conftest import group as modifier_group
from apps.modifier.tests.conftest import link as modifier_link
from apps.modifier.tests.conftest import option as modifier_option
from apps.online_order.models import Order

from .conftest import HUB_DB, dish, employee, run, send

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]

NOT_OFFERED = "This option is not offered with this product."


@pytest.fixture
def aioli(dishes):
    modifier_group("Sauces", min_choices=0, max_choices=2)
    sauce = modifier_option("Sauces", "Aioli", price_delta=50)
    modifier_link("Sauces", product_id=str(dishes["croquettes"].id))
    return sauce


def delete_option(option) -> None:
    run("modifier.option.delete", {"id": str(option.id)})


def accept(order_id):
    return run("online_order.order.accept", {"id": str(order_id)}, employee())


def test_an_option_that_is_gone_is_refused_on_its_line_naming_the_option(table_code, dishes, aioli):
    delete_option(aioli)
    with pytest.raises(Conflict) as refused:
        send(table_code, dish(dishes["cola"]), dish(dishes["croquettes"], option_ids=[str(aioli.id)]))
    assert (refused.value.code, refused.value.fields) == (
        "modifier.option_not_offered",
        {
            "lines.1": NOT_OFFERED,
            "lines.1.option_ids": NOT_OFFERED,
            f"lines.1.option_ids.{aioli.id}": NOT_OFFERED,
        },
    )
    assert Order.objects.count() == 0


def test_a_course_dish_that_is_gone_is_refused_on_its_line_naming_the_dish(table_code, dishes, menu_of_the_day):
    combo, lentils, hake = menu_of_the_day
    gone = str(hake.id)
    run("combo.option.delete", {"id": gone})
    picks = [{"option_id": str(lentils.id)}, {"option_id": gone}]
    with pytest.raises(Conflict) as refused:
        send(table_code, dish(dishes["cola"]), {"combo_id": str(combo.id), "choices": picks})
    message = "That choice is not part of this menu."
    assert refused.value.fields == {"lines.1": message, f"lines.1.choices.{gone}": message}


def test_what_menus_refuses_of_a_line_says_the_line(table_code, dishes, menu_of_the_day):
    combo, lentils, _hake = menu_of_the_day
    with pytest.raises(Conflict) as refused:
        send(table_code, dish(dishes["cola"]), {"combo_id": str(combo.id), "choices": [{"option_id": str(lentils.id)}]})
    assert (refused.value.code, refused.value.fields) == ("combo.group_incomplete", {"lines.1": refused.value.message})


@pytest.mark.parametrize(
    ("language", "message"),
    [
        ("en", "“Aioli” is no longer offered with “Croquettes”."),
        ("es", "«Aioli» ya no se ofrece con «Croquettes»."),
    ],
)
def test_accepting_an_order_whose_option_is_gone_names_the_option_and_its_dish(
    table_code, dishes, aioli, language, message
):
    sent = send(table_code, dish(dishes["cola"]), dish(dishes["croquettes"], option_ids=[str(aioli.id)]))
    delete_option(aioli)
    with translation.override(language), pytest.raises(Conflict) as refused:
        accept(sent.id)
    assert (refused.value.code, refused.value.message) == ("modifier.option_not_offered", message)
    assert Order.objects.get().status == "pending"


def test_accepting_an_order_whose_dish_is_gone_names_the_dish(table_code, dishes):
    sent = send(table_code, dish(dishes["cola"]), dish(dishes["croquettes"]))
    run("inventory.product.delete", {"id": str(dishes["croquettes"].id)})
    with pytest.raises(Conflict) as refused:
        accept(sent.id)
    assert refused.value.code == "sale.product_not_available"
    assert refused.value.message.startswith("“Croquettes”: ")


def test_a_reason_that_already_names_the_dish_does_not_say_it_twice(table_code, dishes):
    sent = send(table_code, dish(dishes["croquettes"]))
    dishes["croquettes"].is_sold_out = True
    dishes["croquettes"].save()
    with pytest.raises(Conflict) as refused:
        accept(sent.id)
    assert refused.value.message == "“Croquettes” is sold out."
