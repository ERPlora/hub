"""The card of a merge of two customers: who stays and who goes, named as the person said them."""

import pytest
from live.errors import Conflict
from live.operations import registry

from apps.customer.models import Customer
from apps.customer.schemas.merging import MergeIn
from base import cards

from .conftest import HUB_DB, ctx_for


def test_the_merge_schema_distinguishes_the_survivor_from_the_duplicate():
    properties = MergeIn.model_json_schema()["properties"]
    for name in ("id", "customer"):
        assert "card that stays" in properties[name]["description"]
    for name in ("absorbed_id", "absorbed"):
        assert "duplicate" in properties[name]["description"]


@HUB_DB
def test_the_reported_merge_keeps_its_confirmation_and_absorbs_the_right_card():
    survivor = Customer.objects.create(name="Ana QA", phone="+34611222333")
    duplicate = Customer.objects.create(name="Ana QA copia", phone="+34611222444")
    op = registry["customer.customer.merge"]
    arguments = {"customer": "611 222 333", "absorbed": "611 222 444"}
    ctx = ctx_for("hub_owner", language="es")

    card = cards.card(op, arguments, "es", ctx)
    assert op.confirmation.risk == "high"
    assert [(field["name"], field["value"]) for field in card["fields"]] == [
        ("customer", "Ana QA"),
        ("absorbed", "Ana QA copia"),
    ]

    op(ctx, op.input.model_validate(arguments))
    survivor.refresh_from_db()
    duplicate.refresh_from_db()
    assert duplicate.merged_into_id == survivor.id
    assert survivor.name == "Ana QA"


@HUB_DB
def test_a_merge_whose_survivor_fits_two_cards_leaves_it_out_of_the_card_and_merges_nothing():
    """The written reference is no name: with two «Ana» the card cannot say which one stays, so it leaves that datum
    out (as an id it cannot name), and the merge refuses: it never merges into the first card that fits."""
    Customer.objects.create(name="Ana", phone="+34611222555")
    Customer.objects.create(name="Ana", phone="+34611222666")
    duplicate = Customer.objects.create(name="Ana QA copia", phone="+34611222444")
    op = registry["customer.customer.merge"]
    arguments = {"customer": "Ana", "absorbed": "611 222 444"}
    ctx = ctx_for("hub_owner", language="es")

    card = cards.card(op, arguments, "es", ctx)
    assert [(field["name"], field["value"]) for field in card["fields"]] == [("absorbed", "Ana QA copia")]

    with pytest.raises(Conflict) as excinfo:
        op(ctx, op.input.model_validate(arguments))
    assert excinfo.value.code == "customer.customer_ambiguous"
    duplicate.refresh_from_db()
    assert duplicate.merged_into_id is None
