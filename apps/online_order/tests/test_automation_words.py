"""What Automations calls this app's data: an order may be a table's or one ordered ahead, for pickup or delivery, and
one time and one address serve both ways of ordering ahead."""

import json
from pathlib import Path

import pytest
from django.apps import apps

from apps.online_order import events

#: The operations over any order; the rest name a table's QR code, a zone, the settings or paying a table's check.
ANY_ORDER = ("online_order.order.", "online_order.public.")
#: Those whose subject is a table, not any order: paying a table's check, and the tables with an order that waits.
ABOUT_TABLES = (
    "online_order.public.check",
    "online_order.public.pay",
    "online_order.public.payment",
    "online_order.order.waiting_tables",
)


def words(app: str, language: str) -> dict:
    path = Path(apps.get_app_config(app).path) / "frontend" / "locale" / f"{language}.json"
    return json.loads(path.read_text(encoding="utf-8"))


def key(name: str) -> str:
    return name.replace(".", "__")


@pytest.mark.parametrize(("language", "table"), [("en", "table"), ("es", "mesa")])
def test_an_order_is_never_called_a_table_s(language, table):
    flow = words("flow", language)["flow"]
    said = {key(name): flow["events"][key(name)] for name in events.ORDER_EVENTS}
    over_orders = {name: text for name, text in flow["actions"].items() if name.startswith(tuple(map(key, ANY_ORDER)))}
    said |= {name: text for name, text in over_orders.items() if name not in map(key, ABOUT_TABLES)}
    assert len(said) > len(events.ORDER_EVENTS)
    assert [name for name, text in said.items() if table in text.lower()] == []


@pytest.mark.parametrize("language", ["en", "es"])
def test_the_address_to_order_ahead_is_called_as_in_the_settings(language):
    share = words("online_order", language)["online_order"]["share"]
    assert words("flow", language)["flow"]["fields"]["pickup_url"] == share["title"]


@pytest.mark.parametrize(("language", "ways"), [("en", ("pickup", "delivery")), ("es", ("recogida", "entrega"))])
def test_its_time_is_said_of_both_ways_of_ordering_ahead(language, ways):
    said = words("flow", language)["flow"]["fields"]["pickup_at"].lower()
    assert [way for way in ways if way not in said] == []
