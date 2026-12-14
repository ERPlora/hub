"""What an app's reaction reads of Customers' events: the card an event is about, the card that stays and the one merged
into it, and the card whose personal data was erased; the rest of the payload is ignored."""

import uuid

import pydantic
import pytest

from base.schemas.customer_events import CardIn, ErasedIn, MergedIn

STAYS = uuid.uuid7()
GONE = uuid.uuid7()


def test_a_card_made_corrected_brought_back_or_deleted_says_which():
    assert CardIn.model_validate({"id": str(STAYS), "name": "Bar La Plaza"}).id == STAYS
    with pytest.raises(pydantic.ValidationError):
        CardIn.model_validate({})


def test_a_merge_says_the_card_that_stays_and_the_one_merged_into_it():
    merged = MergedIn.model_validate({"id": str(STAYS), "absorbed_id": str(GONE), "name": "Bar La Plaza"})
    assert (merged.id, merged.absorbed_id) == (STAYS, GONE)


def test_an_erasure_says_the_card_whose_data_went():
    assert ErasedIn.model_validate({"id": str(GONE), "reason": "asked"}).id == GONE


def test_a_payload_without_its_cards_is_refused():
    with pytest.raises(pydantic.ValidationError):
        MergedIn.model_validate({"id": str(STAYS)})
    with pytest.raises(pydantic.ValidationError):
        ErasedIn.model_validate({})
