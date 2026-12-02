"""Ordering ahead for pickup (ONLINE_ORDER-F09): the same public operations without a table's code.

The customer reads the same menu, and sends lines with their name, their phone and a pickup time today. The time has
to be later than now and within the business's hours, as Schedules answers; the customer's card is found by their
phone in Customers or created there. The order always waits as pending, with no table, and the phone that sent it reads
it back by its id. Nothing is saved when anything is refused.
"""

import datetime as dt

import pytest
from django.utils import timezone
from live.errors import Conflict, InvalidPayload
from live.models import OutboxEvent
from pydantic import ValidationError

from apps.customer.models import Customer
from apps.online_order import services
from apps.online_order.models import Order
from apps.online_order.schemas import PublicSendIn
from base.business import business_zone
from base.throttle import RateLimited

from .conftest import HUB_DB, ctx_for, dish, run, send, visitor

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]

SEND = "online_order.public.send"
NOON = dt.time(12, 0)


def week(open_all_day: bool) -> None:
    """Every day of the business's usual week open 24 hours, or closed."""
    intervals = [{"open_time": "00:00", "close_time": "00:00"}] if open_all_day else []
    for weekday in range(7):
        run(
            "schedule.week.set_day",
            {"weekday": weekday, "is_closed": not open_all_day, "intervals": intervals},
            ctx_for("hub_owner"),
        )


@pytest.fixture
def noon(monkeypatch):
    """Today at noon on the business's clock, as now."""
    moment = dt.datetime.combine(dt.date(2026, 12, 2), NOON, tzinfo=business_zone())
    monkeypatch.setattr(timezone, "now", lambda: moment)
    return moment


@pytest.fixture
def open_all_day(noon):
    week(open_all_day=True)
    return noon


def pickup(*lines: dict, name="Ana García", phone="600111222", time="13:30"):
    return run(SEND, {"lines": list(lines), "pickup": {"name": name, "phone": phone, "time": time}}, visitor())


def test_it_waits_as_pending_without_a_table_with_the_customer_s_card_and_the_time(open_all_day, dishes):
    sent = pickup(dish(dishes["croquettes"], 2, notes="No salt"))
    order = Order.objects.get()
    card = Customer.objects.get()
    assert (sent.id, sent.status, sent.total) == (order.id, "pending", 1500)
    assert (order.channel, order.table_id, order.customer_id) == ("takeaway", None, card.id)
    assert order.pickup_at == open_all_day.replace(hour=13, minute=30)
    assert (card.name, card.phone, card.source) == ("Ana García", "+34600111222", "website")
    assert [(line.name, line.quantity, line.notes) for line in order.lines.all()] == [("Croquettes", 2, "No salt")]


def test_the_card_with_that_phone_and_that_name_is_the_customer_s(open_all_day, dishes):
    # «Alba» comes first by name: the card taken is the one with the name, not the first.
    run("customer.customer.create", {"name": "Alba", "phone": "600111222"})
    ana = run("customer.customer.create", {"name": "ana garcía", "phone": "+34 600 111 222"})
    pickup(dish(dishes["cola"]))
    assert Order.objects.get().customer_id == ana.id
    assert Customer.objects.count() == 2


def test_a_card_with_that_phone_and_another_name_is_taken_when_none_has_the_name(open_all_day, dishes):
    luis = run("customer.customer.create", {"name": "Luis", "phone": "600111222"})
    pickup(dish(dishes["cola"]))
    assert (Order.objects.get().customer_id, Customer.objects.count()) == (luis.id, 1)


@pytest.mark.parametrize(
    ("open_hours", "time", "code"),
    [(True, "11:59", "online_order.pickup_past"), (True, "12:00", "online_order.pickup_past"),
     (False, "13:30", "online_order.pickup_closed")],
)
def test_a_time_already_passed_or_when_the_business_is_closed_saves_nothing(noon, dishes, open_hours, time, code):
    week(open_all_day=open_hours)
    with pytest.raises(Conflict) as refused:
        pickup(dish(dishes["cola"]), time=time)
    assert (refused.value.code, list(refused.value.fields)) == (code, ["pickup.time"])
    assert (Order.objects.count(), Customer.objects.count()) == (0, 0)


def test_a_phone_customers_cannot_read_is_refused_on_its_field_and_saves_nothing(open_all_day, dishes):
    with pytest.raises(InvalidPayload) as refused:
        pickup(dish(dishes["cola"]), phone="not a phone")
    assert (refused.value.code, list(refused.value.fields)) == ("customer.phone_invalid", ["pickup.phone"])
    assert (Order.objects.count(), Customer.objects.count()) == (0, 0)


def test_its_event_names_the_order_with_no_table(open_all_day, dishes):
    OutboxEvent.objects.all().delete()
    sent = pickup(dish(dishes["cola"]))
    sent_events = OutboxEvent.objects.filter(name="online_order.order.sent").values_list("payload", flat=True)
    assert list(sent_events) == [{"order_id": str(sent.id), "table_id": None, "total": 250}]


def test_never_auto_accepted(open_all_day, dishes):
    run("online_order.settings.update", {"auto_accept": True})
    assert pickup(dish(dishes["cola"])).status == "pending"


@pytest.mark.parametrize(
    "body",
    [{"lines": [{"product_id": "0" * 32}]}, {"code": "abc", "lines": [{"product_id": "0" * 32}], "pickup": {
        "name": "Ana", "phone": "600111222", "time": "13:30"}}],
)
def test_a_table_s_code_or_the_pickup_details_one_of_them(body):
    with pytest.raises(ValidationError):
        PublicSendIn.model_validate(body)


@pytest.mark.parametrize("details", [{"name": " ", "phone": "600111222", "time": "13:30"},
                                     {"name": "Ana", "phone": "", "time": "13:30"},
                                     {"name": "Ana", "phone": "600111222", "time": "25:00"}])
def test_a_name_a_phone_and_a_time_of_the_day(details):
    with pytest.raises(ValidationError):
        PublicSendIn.model_validate({"lines": [{"product_id": "0" * 32}], "pickup": details})


def test_too_many_from_one_device_or_in_the_business_are_refused(monkeypatch, open_all_day, dishes):
    monkeypatch.setattr(services, "TABLE_LIMIT", 1)
    pickup(dish(dishes["cola"]))
    with pytest.raises(RateLimited):
        pickup(dish(dishes["cola"]))
    assert Order.objects.count() == 1


def test_the_pickup_menu_is_the_table_s_without_a_table(open_all_day, dishes, table_code):
    menu = run("online_order.public.menu", {}, visitor())
    table_menu = run("online_order.public.menu", {"code": table_code}, visitor())
    assert (menu.table_number, menu.zone_name, menu.ordering_open) == (None, None, True)
    assert menu.groups == table_menu.groups
    options = run("online_order.public.options", {"product_id": str(dishes["croquettes"].id)}, visitor())
    assert options.product_id == dishes["croquettes"].id


def test_the_phone_reads_its_pickup_orders_and_no_table_s(open_all_day, dishes, table_code):
    sent = pickup(dish(dishes["cola"]))
    at_table = send(table_code, dish(dishes["cola"]))
    read = run("online_order.public.orders", {"ids": [str(sent.id), str(at_table.id)]}, visitor()).orders
    assert [(order.id, order.status, order.pickup_at) for order in read] == [
        (sent.id, "pending", open_all_day.replace(hour=13, minute=30))
    ]
    by_table = run("online_order.public.orders", {"code": table_code, "ids": [str(sent.id)]}, visitor()).orders
    assert by_table == []


def test_ordering_only_within_hours_is_the_tables_the_pickup_time_rules_pickup(noon, dishes, table_code):
    for weekday in range(7):
        run(
            "schedule.week.set_day",
            {"weekday": weekday, "is_closed": False, "intervals": [{"open_time": "13:00", "close_time": "23:00"}]},
            ctx_for("hub_owner"),
        )
    run("online_order.settings.update", {"only_when_open": True})
    assert run("online_order.public.menu", {"code": table_code}, visitor()).ordering_open is False
    assert run("online_order.public.menu", {}, visitor()).ordering_open is True
    assert pickup(dish(dishes["cola"]), time="13:30").status == "pending"
