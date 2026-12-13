"""What the card of a write says of a card, a group, a tag or a custom field: the read finds it as its write does, by
its id whatever name comes beside it, else by its name (a card also by its phone or email), the active one first."""

import pytest
from django.utils import timezone
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import INTERNAL, get
from pydantic import ValidationError

from base.permissions import permissions_of_role

from .conftest import HUB_DB, card, ctx_for
from .test_assistant_card_records import MODELS, read, two


#: The reads of a group, a tag or a custom field: what names it on a card by its id, and what finds it by the words a
#: write takes it by, which that write checks before its card.
NAMED_READS = [f"customer.{kind}.{read}" for kind in ("group", "tag", "field") for read in ("detail", "find")]


@HUB_DB
@pytest.mark.parametrize("name", NAMED_READS)
def test_the_reads_find_a_group_a_tag_or_a_field_by_its_name_as_their_writes_do(name):
    """In any case, the active one before one no longer active, as ``find_group`` and its neighbours find it (hub#1280);
    a name that fits none is not found."""
    kind = name.split(".")[1]
    MODELS[kind].objects.create(name="VIP", is_active=False)
    active = MODELS[kind].objects.create(name="vip")
    assert read(name, {kind: "Vip"}).id == active.id
    with pytest.raises(NotFound):
        read(name, {kind: "Nobody"})


@HUB_DB
@pytest.mark.parametrize("name", NAMED_READS)
def test_the_reads_take_a_group_a_tag_or_a_field_by_its_id_whatever_name_comes_beside_it(name):
    """The id wins, as in their writes (``_find_named``)."""
    kind = name.split(".")[1]
    own, other = two(kind)
    assert read(name, {"id": str(own.id), kind: other.name}).id == own.id


# ── A card said by a write that takes it by its id or by words ────────────────────────────────────────────────────────
# ``customer.customer.find`` finds the card of a change, a deletion, an erasure or a card's groups and tags as those
# writes find it, so the assistant's card names it and the write checks it before the card; ``customer.customer
# .merge_target`` and ``customer.customer.duplicate``, the card that stays and the duplicate of a merge;
# ``customer.customer.said``, the card a note, an activity or a consent hangs from, or the one put on an order.

READS_OF_A_CARD = {
    "customer.customer.find": ("id", "customer"),
    "customer.customer.merge_target": ("id", "customer"),
    "customer.customer.duplicate": ("absorbed_id", "absorbed"),
    "customer.customer.said": ("customer_id", "customer"),
}
#: The reads of a card that must be said, by its id or by words.
SAID_OR_REFUSED = ("customer.customer.find", "customer.customer.merge_target", "customer.customer.duplicate")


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


# ── What each read a write checks with asks for ──────────────────────────────────────────────────────────────────
# A read a write checks before its card asks for what that write asks for, no more: any of the permissions of the writes
# it checks. A merge and a change of a group, a tag or a field are approved by a manager for whoever lacks their
# permission, so their reads also let in whoever sees the customers: the employee who asks for the approval gets the
# card that names the record, and whoever does not see the customers (the accountant) hears no name.

ASKS = {
    "customer.customer.find": ("customer.manage", "customer.delete", "customer.erase"),
    "customer.customer.said": ("customer.manage", "customer.record_activity"),
    "customer.customer.merge_target": ("customer.merge", "customer.view"),
    "customer.customer.duplicate": ("customer.merge", "customer.view"),
    "customer.group.find": ("customer.configure", "customer.delete", "customer.view"),
    "customer.tag.find": ("customer.configure", "customer.delete", "customer.view"),
    "customer.field.find": ("customer.configure", "customer.view"),
}


def said_to(name: str) -> dict:
    """What a person says to ``name`` that one record fits, made here."""
    kind = name.split(".")[1]
    if kind == "customer":
        card("Luis Gómez")
        return {READS_OF_A_CARD[name][1]: "Luis"}
    MODELS[kind].objects.create(name="Regulars")
    return {kind: "regulars"}


@HUB_DB
@pytest.mark.parametrize(("name", "permission"), [(name, held) for name, asks in ASKS.items() for held in asks])
def test_each_permission_a_checked_write_asks_for_reads_on_its_own(name, permission):
    assert read(name, said_to(name), ctx_for(permissions={permission})).name in {"Luis Gómez", "Regulars"}


@HUB_DB
@pytest.mark.parametrize("name", ASKS)
def test_every_other_permission_of_the_business_together_finds_nothing(name):
    """Not one of the business's permissions but those of its writes lets the read through: every other one of Customers,
    and of every other app, together."""
    others = set(permissions_of_role("hub_admin")) - set(ASKS[name])
    with pytest.raises(PermissionDenied):
        read(name, said_to(name), ctx_for(permissions=others))


@pytest.mark.parametrize("name", ASKS)
def test_the_reads_a_write_checks_with_are_no_tool_of_the_assistant_nor_have_a_route(name):
    op = get(name)
    assert op.ai is INTERNAL and not op.expose_api
