"""The time left empty when ordering ahead (ONLINE_ORDER-F09, ONLINE_ORDER-F14): its field says it is required.

The customer who sends their pickup or delivery order without choosing a time has left a required field empty, as
with the name: the field says so with the same words, never that what they wrote is not valid.
"""

import pytest

from base.tests.test_public_door import door

from .conftest import HUB_DB, delivery_details, dish, week

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "pickup_on", "delivery_on")]

SEND = "online_order.public.send"
REQUIRED = "Este campo es obligatorio."


@pytest.mark.parametrize(
    ("block", "details"),
    [
        ("pickup", {"name": "", "phone": "600111222", "time": ""}),
        ("delivery", delivery_details(name="", time="")),
    ],
)
def test_an_empty_time_is_said_to_be_required_as_an_empty_name_is(client, noon, dishes, centre, block, details):
    week(open_all_day=True)
    body = {"lines": [dish(dishes["croquettes"], 2)], block: details}
    refused = door(client, SEND, body, HTTP_ACCEPT_LANGUAGE="es")
    assert (refused.status_code, refused.json()["error"]["fields"]) == (
        422,
        {f"{block}.name": REQUIRED, f"{block}.time": REQUIRED},
    )
