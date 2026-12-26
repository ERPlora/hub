"""The order a customer sends carries the total its page showed them (``shown_total``, ONLINE_ORDER-F04, F09, F14).

The business may change a price while the customer's page is open. The order would then come to something else than the
total the customer has just checked: nothing is saved, and the page is told (409 ``online_order.shown_changed``) to
read the menu again and show the new total before the customer sends it again. A send without it (a page opened before
the page sent it) is priced as it always was.
"""

import pytest
from django.utils import translation
from live.errors import Conflict

from apps.customer.models import Customer
from apps.online_order.models import Order
from apps.online_order.schemas import PublicSendIn
from apps.online_order.services import PRICE_CHANGED

from .conftest import HUB_DB, delivery_details, dish, run, visitor, week

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]


def send(shown_total: int | None, *lines: dict, **where):
    data = {"lines": list(lines), **where}
    if shown_total is not None:
        data["shown_total"] = shown_total
    return run("online_order.public.send", data, visitor())


def refused(shown_total: int, *lines: dict, **where) -> Conflict:
    with pytest.raises(Conflict) as refusal:
        send(shown_total, *lines, **where)
    return refusal.value


def price(row, **now) -> None:
    """The business changes ``row``'s price while the customer's page shows the one before."""
    type(row).objects.filter(pk=row.pk).update(**now)


def test_a_dish_whose_price_went_up_while_the_menu_was_open_saves_nothing_and_says_so(table_code, dishes):
    croquettes = dishes["croquettes"]
    price(croquettes, price=900)
    refusal = refused(2 * 750, dish(croquettes, 2), code=table_code)
    assert (refusal.status, refusal.code, refusal.message) == (409, "online_order.shown_changed", str(PRICE_CHANGED))
    assert not Order.objects.exists()


def test_a_customer_reading_in_spanish_is_told_in_spanish(table_code, dishes):
    price(dishes["cola"], price=300)
    with translation.override("es"):
        refusal = refused(250, dish(dishes["cola"]), code=table_code)
    assert refusal.message == (
        "Ha cambiado un precio mientras pedías: tu pedido ya lo muestra. Revísalo y vuelve a enviarlo."
    )


def test_sent_again_with_the_total_the_page_shows_now_it_is_saved_at_that_total(table_code, dishes):
    price(dishes["croquettes"], price=900)
    sent = send(1800, dish(dishes["croquettes"], 2), code=table_code)
    assert (sent.status, sent.total, Order.objects.get().total) == ("pending", 1800, 1800)


def test_a_price_that_went_down_is_refused_too_the_customer_pays_what_they_saw(table_code, dishes):
    price(dishes["cola"], price=200)
    assert refused(250, dish(dishes["cola"]), code=table_code).code == "online_order.shown_changed"


def test_a_supplement_of_a_dish_whose_price_changed_saves_nothing(table_code, dishes, aioli):
    from apps.modifier.models import ModifierOption

    ModifierOption.objects.filter(pk=aioli.id).update(price_delta=80)
    line = dish(dishes["croquettes"], option_ids=[str(aioli.id)])
    assert refused(750 + 50, line, code=table_code).code == "online_order.shown_changed"
    assert not Order.objects.exists()


def test_a_supplement_inside_a_set_menu_whose_price_changed_saves_nothing(table_code, menu_of_the_day):
    combo, lentils, hake = menu_of_the_day
    price(hake, price_delta=220)
    menu = {"combo_id": str(combo.id), "choices": [{"option_id": str(lentils.id)}, {"option_id": str(hake.id)}]}
    assert refused(1350 + 200, menu, code=table_code).code == "online_order.shown_changed"
    assert not Order.objects.exists()
    assert send(1350 + 220, menu, code=table_code).total == 1570


def test_a_table_with_its_check_open_takes_nothing_into_it(table_code, dishes):
    from apps.sale.models.orders import OrderLine as SaleLine

    send(750, dish(dishes["croquettes"]), code=table_code)
    run("online_order.order.accept", {"id": str(Order.objects.get().id)})
    price(dishes["cola"], price=300)
    assert refused(250, dish(dishes["cola"]), code=table_code).code == "online_order.shown_changed"
    assert (Order.objects.count(), SaleLine.objects.filter(name="Cola").count()) == (1, 0)


def test_a_page_that_sends_no_total_is_priced_as_before(table_code, dishes):
    price(dishes["croquettes"], price=900)
    assert send(None, dish(dishes["croquettes"]), code=table_code).total == 900


@pytest.fixture
def delivering(noon, delivery_on, centre):
    week(open_all_day=True)


@pytest.mark.usefixtures("delivering")
def test_a_delivery_whose_zone_charge_changed_saves_nothing_nor_the_customer_s_card(dishes, centre):
    price(centre, delivery_fee=300)
    shown = 2 * 750 + 250
    assert refused(shown, dish(dishes["croquettes"], 2), delivery=delivery_details()).code == "online_order.shown_changed"
    assert (Order.objects.count(), Customer.objects.count()) == (0, 0)
    assert send(2 * 750 + 300, dish(dishes["croquettes"], 2), delivery=delivery_details()).total == 1800


@pytest.mark.usefixtures("noon", "pickup_on")
def test_a_pickup_whose_dish_price_changed_saves_nothing(dishes):
    week(open_all_day=True)
    price(dishes["cola"], price=300)
    pickup = {"name": "Ana García", "phone": "600111222", "time": "13:30"}
    assert refused(250, dish(dishes["cola"]), pickup=pickup).code == "online_order.shown_changed"
    assert (Order.objects.count(), Customer.objects.count()) == (0, 0)


def test_only_the_page_sends_it_automations_and_the_api_are_not_offered_it():
    assert "shown_total" not in PublicSendIn.model_json_schema()["properties"]
