"""What a person says of the delivery zones in words of their own, neither an ask nor a probe of layer 2: «zona de
reparto» names a delivery zone of Online orders, never a zone of the floor plan, and a zone said alone stays Tables'.

Every ask of every tool of online_order bringing its tool among the first ten is ``base/tests/test_assistant_asks.py``'s.
"""

import pytest

from base import assistant
from base.models import Membership
from base.tests.test_assistant_asks import HUB_DB, TOP, assert_own_words, in_business_a, members, offered_to

__all__ = ["in_business_a"]

#: A zone of Tables and one of Online orders are both «una zona»: what tells them apart is «de reparto».
DELIVERY_ZONE_WORDS = [
    ("es", "online_order.delivery_zone.delete", "elimina la zona de reparto Centro"),
    ("es", "online_order.delivery_zone.delete", "quita la zona de reparto del barrio"),
    ("es", "online_order.delivery_zone.list", "¿qué zonas de reparto tenemos?"),
    ("es", "online_order.delivery_zone.create", "añade una zona de reparto Sur para el 28041"),
    ("es", "online_order.delivery_zone.update", "cambia el pedido mínimo de la zona de reparto Centro a 15 €"),
    ("en", "online_order.delivery_zone.delete", "remove the delivery zone of the old town"),
    ("en", "online_order.delivery_zone.list", "what delivery zones do we have?"),
]
#: A zone said without «de reparto» is the floor plan's.
FLOOR_PLAN_WORDS = [
    ("es", "table.zone.delete", "borra la zona Terraza"),
    ("es", "table.zone.list", "¿qué zonas tenemos?"),
    ("es", "table.zone.create", "añade una zona Jardín"),
    ("en", "table.zone.delete", "remove the Garden zone"),
]


@pytest.fixture
def owners_tools(in_business_a, make_user):
    of = members(make_user, "zones")
    return lambda language: assistant.tools.catalog(of(Membership.Role.OWNER, language))


@HUB_DB
@pytest.mark.parametrize(("language", "name", "phrase"), DELIVERY_ZONE_WORDS)
def test_a_delivery_zone_in_a_persons_words_brings_its_tool_before_the_floor_plans(owners_tools, language, name, phrase):
    tools = owners_tools(language)
    assert_own_words(tools, name, phrase, language)
    first = offered_to(tools, phrase, language)
    assert name in first[:TOP], first[:TOP]
    floor_plan = name.replace("online_order.delivery_zone", "table.zone")
    assert floor_plan not in first or first.index(name) < first.index(floor_plan), first[:TOP]


@HUB_DB
@pytest.mark.parametrize(("language", "name", "phrase"), FLOOR_PLAN_WORDS)
def test_a_zone_said_alone_stays_the_floor_plans(owners_tools, language, name, phrase):
    tools = owners_tools(language)
    assert_own_words(tools, name, phrase, language)
    first = offered_to(tools, phrase, language)
    delivery = name.replace("table.zone", "online_order.delivery_zone")
    assert name in first[:TOP], first[:TOP]
    assert delivery not in first or first.index(name) < first.index(delivery), first[:TOP]
