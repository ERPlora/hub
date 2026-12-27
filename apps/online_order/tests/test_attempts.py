"""An order sent again by the same attempt (ONLINE_ORDER-F04, F05, F09, F14): the answer of the first was lost on its
way, on a phone whose coverage comes and goes, and «Send order» sends it again with its key. One order, and the retry
gets it; at a table with an open check, its dishes go into the check and to the kitchen once."""

import pytest
from django.utils import timezone
from live.errors import Conflict

from apps.customer.models import Customer
from apps.online_order.models import Order
from apps.online_order.services import TABLE_LIMIT
from apps.sale.models.orders import Order as Check
from apps.table.models import TableSession
from base.tests.sent_twice import sent_twice

from .conftest import (
    HUB_DB,
    ctx_for,
    delivery_details,
    dish,
    employee,
    events,
    make_table,
    make_zone,
    regenerate,
    run,
    visitor,
    week,
)

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]

SEND = "online_order.public.send"
KEY = "order-0190c5a0-0001"
PICKUP = {"name": "Ana García", "phone": "600111222", "time": "13:30"}


def sent(body: dict, key: str | None = KEY):
    """What the page's «Send order» answers for ``body``, sent with the attempt's ``key``."""
    return run(SEND, {**body, **({} if key is None else {"attempt_key": key})}, visitor())


@pytest.fixture
def open_all_day(noon):
    week()
    return noon


def test_a_table_s_order_sent_again_is_one_order_waiting(table_code, dishes):
    body = {"code": table_code, "lines": [dish(dishes["croquettes"], 2)]}
    first, again = sent_twice("online_order.public.send", lambda attempt_key: sent(body, attempt_key), KEY)
    assert (again.id, again.status, again.total) == (first.id, "pending", 1500)
    assert Order.objects.count() == 1
    assert len(events("online_order.order.sent")) == 1


def test_an_order_sent_again_into_the_table_s_open_check_goes_into_it_once(dishes):
    table = make_table("4", make_zone("Terrace"))
    code = regenerate(table)
    run("table.session.open", {"table_id": str(table.id)}, employee())
    body = {"code": code, "lines": [dish(dishes["cola"])]}
    first, again = sent(body), sent(body)
    assert (again.id, again.status, again.total) == (first.id, "accepted", 250)
    assert [line.name for line in Check.objects.get().lines.all()] == ["Cola"]
    assert len(events("sale.order.fired")) == 1


def test_an_order_accepted_automatically_sent_again_opens_one_check(table_code, dishes):
    run("online_order.settings.update", {"auto_accept": True})
    body = {"code": table_code, "lines": [dish(dishes["cola"])]}
    first, again = sent(body), sent(body)
    assert (again.id, again.status) == (first.id, "accepted")
    assert (TableSession.objects.count(), Check.objects.get().lines.count()) == (1, 1)


def test_an_order_for_pickup_sent_again_is_one_order_for_one_card(open_all_day, pickup_on, dishes):
    body = {"lines": [dish(dishes["cola"])], "pickup": PICKUP}
    first, again = sent(body), sent(body)
    assert (again.id, again.status, again.total) == (first.id, "pending", 250)
    assert (Order.objects.count(), Customer.objects.count()) == (1, 1)


def test_an_order_for_delivery_sent_again_is_one_delivery_with_one_charge(open_all_day, delivery_on, centre, dishes):
    body = {"lines": [dish(dishes["croquettes"], 2)], "delivery": delivery_details()}
    first, again = sent(body), sent(body)
    assert (again.id, again.status, again.total) == (first.id, "pending", 1500 + 250)
    assert Order.objects.count() == 1


def test_orders_without_a_key_or_with_another_are_other_orders(table_code, dishes):
    body = {"code": table_code, "lines": [dish(dishes["cola"])]}
    for key in (None, None, KEY, f"{KEY}-other"):
        sent(body, key)
    assert Order.objects.count() == 4


def test_its_key_with_other_content_is_refused_and_saves_nothing_more(table_code, dishes):
    sent({"code": table_code, "lines": [dish(dishes["cola"])]})
    with pytest.raises(Conflict) as refused:
        sent({"code": table_code, "lines": [dish(dishes["cola"]), dish(dishes["croquettes"])]})
    assert (refused.value.code, refused.value.message) == (
        "online_order.attempt_key_reused",
        "Your order was already sent, as it was before your latest changes. Sending it again sends another order.",
    )
    assert Order.objects.get().lines.count() == 1


def test_the_order_sent_again_is_answered_even_when_its_table_reached_its_limit_since(table_code, dishes):
    body = {"code": table_code, "lines": [dish(dishes["cola"])]}
    first = sent(body)
    for _ in range(TABLE_LIMIT - 1):
        sent(body, key=None)
    assert sent(body).id == first.id
    assert Order.objects.count() == TABLE_LIMIT


def test_the_order_for_pickup_sent_again_is_answered_once_its_time_has_passed(open_all_day, pickup_on, dishes, monkeypatch):
    body = {"lines": [dish(dishes["cola"])], "pickup": {**PICKUP, "time": "12:30"}}
    first = sent(body)
    monkeypatch.setattr(timezone, "now", lambda: open_all_day.replace(minute=45))
    assert sent(body).id == first.id


def test_erasing_the_customer_leaves_nothing_of_what_the_attempt_sent(open_all_day, pickup_on, dishes):
    sent({"lines": [dish(dishes["cola"])], "pickup": PICKUP})
    card = Order.objects.get().customer_id
    run("customer.customer.erase", {"id": str(card)}, ctx_for("hub_owner"))
    erased = run("online_order.customer.erase", {"id": str(card)}, ctx_for(permissions={"online_order.system"}))
    assert erased.changed == 1
    assert Order.objects.values_list("attempt_key", "attempt_digest").get() == (None, "")
