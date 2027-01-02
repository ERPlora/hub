"""What the assistant reads of the stock control of a product and of the business (INVENTORY-F19, F20): beside the yes
or no, its name in the person's language. With the datum in English alone (``track_stock: true``) the assistant
translated it by itself and once and again wrote it with a word of another alphabet (hub#2237)."""

import dataclasses
import json

import pytest
from live.operations import get


from .conftest import HUB_DB, ctx_for, product

pytestmark = HUB_DB

NAMES = {
    "es": {"true": "Control de stock: activado", "false": "Control de stock: desactivado"},
    "en": {"true": "Stock control: on", "false": "Stock control: off"},
}


@pytest.fixture(params=["es", "en"])
def person(request, make_user):
    return dataclasses.replace(ctx_for(actor=make_user("admin")), language=request.param)


def heard(plan: dict) -> dict:
    """What the model reads of the tool the turn ``plan`` ran."""
    return json.loads(plan["append"][0]["content"])


def named(person, *values: str) -> dict:
    return {value: NAMES[person.language][value] for value in values}


def test_what_a_screen_or_the_public_api_reads_is_the_same_as_before(person):
    product("Croquetas", track_stock=True)
    op = get("inventory.product.get")
    answer = op(person, op.input(product="Croquetas")).model_dump(mode="json")
    assert "screen_names" not in answer
    assert (answer["track_stock"], answer["tracks_stock"]) == (True, True)
