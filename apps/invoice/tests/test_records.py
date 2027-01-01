"""The name of the catalogue's product or service a line of Invoicing names, for the assistant's card
(``invoice.record.get``). Invoicing requires neither Inventory nor Services, so it asks them by the name of their own
reads, as whoever writes reads them: one that is not there, an app that is off or a person who may not read it names
nothing, and the card leaves it out, never saying an id."""

import json

import pytest
from live.errors import AppInactive, NotFound, PermissionDenied
from live.operations import get
from pydantic import ValidationError

from apps.invoice.tests.conftest import HUB_DB, ctx_for, run
from apps.invoice.tests.quoted import CUSTOMER
from apps.invoice.tests.test_line_catalog_refs import bottles, physio, session, shampoo
from base import activation
from base import cards
from base.tests.test_assistant_card_values_references import AN_ID

pytestmark = HUB_DB
#: The fixtures taken from the tests of the references: the catalogue's shampoo and physiotherapy session.
__all__ = ["physio", "shampoo"]

NOBODY = "0193b2c4-0000-7000-8000-000000000000"


def named(**record) -> str:
    return run("invoice.record.get", {key: str(value) for key, value in record.items()}).name


def card_lines(write: str, data: dict, ctx=None) -> list[dict]:
    card = cards.card(get(write), data, "en", ctx or ctx_for())
    assert not AN_ID.search(json.dumps(card, ensure_ascii=False))
    lines = next(field["value"] for field in card["fields"] if field["name"] == "lines")
    return [{key: line.get(key) for key in ("description", "product_id", "service_id")} for line in lines]


def test_a_product_and_a_service_are_named_as_their_apps_name_them(shampoo, physio):
    assert (named(product_id=shampoo.id), named(service_id=physio.id)) == ("Shampoo", "Physio session")


@pytest.mark.parametrize("record", [{}, {"product_id": NOBODY, "service_id": NOBODY}])
def test_exactly_one_record_is_asked(record):
    with pytest.raises(ValidationError):
        run("invoice.record.get", record)


def test_one_that_is_not_there_or_whose_app_is_off_or_not_theirs_to_read_names_nothing(shampoo, monkeypatch):
    with pytest.raises(NotFound):
        named(product_id=NOBODY)
    with pytest.raises(PermissionDenied):
        run("invoice.record.get", {"product_id": str(shampoo.id)}, ctx_for("hub_accountant"))
    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"inventory"}))
    with pytest.raises(AppInactive):
        named(product_id=shampoo.id)


def test_the_card_of_a_quote_names_the_product_and_the_service_of_its_lines(shampoo, physio):
    data = {**CUSTOMER, "lines": [bottles(shampoo), session(physio)]}
    assert card_lines("invoice.quote.create", data) == [
        {"description": "Shampoo", "product_id": "Shampoo", "service_id": None},
        {"description": "Physio session", "product_id": None, "service_id": "Physio session"},
    ]


def test_with_its_app_off_the_card_leaves_the_product_out(shampoo, monkeypatch):
    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"inventory"}))
    data = {**CUSTOMER, "lines": [bottles(shampoo)]}
    assert card_lines("invoice.quote.create", data) == [
        {"description": "Shampoo", "product_id": None, "service_id": None}
    ]
