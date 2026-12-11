"""What the card of a write says of a card, a group, a tag or a custom field: the read finds it as its write does, by
its id whatever name comes beside it, else by its name (a card also by its phone or email), the active one first."""

import pytest
from django.utils import timezone
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import INTERNAL, get
from pydantic import ValidationError

from .conftest import HUB_DB, card, ctx_for
from .test_assistant_card_records import MODELS, read, two


@HUB_DB
@pytest.mark.parametrize("kind", ["group", "tag", "field"])
def test_the_reads_find_a_group_a_tag_or_a_field_by_its_name_as_their_writes_do(kind):
    """In any case, the active one before one no longer active, as ``find_group`` and its neighbours find it (hub#1280);
    a name that fits none is not found."""
    MODELS[kind].objects.create(name="VIP", is_active=False)
    active = MODELS[kind].objects.create(name="vip")
    assert read(f"customer.{kind}.detail", {kind: "Vip"}).id == active.id
    with pytest.raises(NotFound):
        read(f"customer.{kind}.detail", {kind: "Nobody"})


@HUB_DB
@pytest.mark.parametrize("kind", ["group", "tag", "field"])
def test_the_reads_take_a_group_a_tag_or_a_field_by_its_id_whatever_name_comes_beside_it(kind):
    """The id wins, as in their writes (``_find_named``)."""
    own, other = two(kind)
    assert read(f"customer.{kind}.detail", {"id": str(own.id), kind: other.name}).id == own.id


# ── A card said by a write that takes it by its id or by words ────────────────────────────────────────────────────────
# ``customer.customer.find`` finds the card of a change, a deletion, an erasure or a card's groups and tags as those
# writes find it, so the assistant's card names it and the write checks it before the card; ``customer.customer
# .duplicate``, the duplicate a merge absorbs; ``customer.customer.said``, the card a note, an activity or a consent
# hangs from, or the one put on an order.

READS_OF_A_CARD = {
    "customer.customer.find": ("id", "customer"),
    "customer.customer.duplicate": ("absorbed_id", "absorbed"),
    "customer.customer.said": ("customer_id", "customer"),
}
#: The reads of a card that must be said, by its id or by words.
SAID_OR_REFUSED = ("customer.customer.find", "customer.customer.duplicate")


@HUB_DB
@pytest.mark.parametrize(("name", "data"), READS_OF_A_CARD.items())
def test_words_one_card_fits_find_it_in_full(name, data):
    id_datum, said = data
    luis = card("Luis Gómez", email="luis@example.com")
    card("Ana García")
    expected = {"id": luis.id, "name": "Luis Gómez"}
    assert read(name, {said: "luis"}).model_dump() == expected
    assert read(name, {said: "luis@example.com"}).model_dump() == expected
    assert read(name, {id_datum: str(luis.id), said: "Ana García"}).model_dump() == expected


@HUB_DB
@pytest.mark.parametrize(("name", "data"), READS_OF_A_CARD.items())
def test_words_several_cards_fit_are_refused_naming_them(name, data):
    _, said = data
    card("Ana García")
    card("Ana Pérez")
    with pytest.raises(Conflict) as several:
        read(name, {said: "Ana"})
    assert several.value.code == "customer.customer_ambiguous"
    assert "Ana García" in several.value.message and "Ana Pérez" in several.value.message


@HUB_DB
@pytest.mark.parametrize(("name", "data"), READS_OF_A_CARD.items())
def test_words_no_card_fits_are_refused(name, data):
    _, said = data
    card("Luis Gómez")
    with pytest.raises(NotFound) as none:
        read(name, {said: "Marta"})
    assert none.value.code == "customer.customer_unavailable"


@HUB_DB
def test_a_card_already_deleted_is_found_by_its_id_as_deleting_or_erasing_it_again_takes_it():
    """Deleting or erasing a card already gone answers well; by words, only a live card is found, as everywhere."""
    gone = card("Luis Gómez", deleted_at=timezone.now())
    assert read("customer.customer.find", {"id": str(gone.id)}).model_dump() == {"id": gone.id, "name": "Luis Gómez"}
    with pytest.raises(NotFound):
        read("customer.customer.find", {"customer": "Luis"})
    with pytest.raises(NotFound):
        read("customer.customer.duplicate", {"absorbed_id": str(gone.id)})


@pytest.mark.parametrize("name", SAID_OR_REFUSED)
def test_a_card_is_said_by_its_id_or_by_words(name):
    with pytest.raises(ValidationError):
        get(name).input.model_validate({})


@HUB_DB
def test_the_card_something_hangs_from_said_by_nothing_is_nobody():
    """Putting nobody on an order takes the customer off it: nothing to find."""
    card("Luis Gómez")
    assert read("customer.customer.said", {}).model_dump() == {"id": None, "name": ""}
    assert read("customer.customer.said", {"customer": ""}).model_dump() == {"id": None, "name": ""}


@HUB_DB
@pytest.mark.parametrize("name", READS_OF_A_CARD)
def test_whoever_may_not_see_the_customers_hears_so_before_one_is_found(name):
    card("Luis Gómez")
    denied = ctx_for(permissions=set(ctx_for().permissions) - {"customer.view"})
    with pytest.raises(PermissionDenied):
        read(name, {READS_OF_A_CARD[name][1]: "Luis"}, denied)


@pytest.mark.parametrize("name", READS_OF_A_CARD)
def test_the_reads_of_a_card_are_no_tool_of_the_assistant_nor_have_a_route(name):
    op = get(name)
    assert op.ai is INTERNAL and not op.expose_api
