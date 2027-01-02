"""STAFF-F03 from the assistant: «link Ana's record to her account». The model reads the accounts a record can hang from
in the same list as the record form's selector (``staff.account.list``), with the id the record takes; the card says
the name of the account it links, and an account it cannot name never reaches a card."""

import json

import pytest
from live.operations import get

from apps.staff.models import Member
from base import cards
from base.models import Membership
from base.tests.test_services_assistant import call

from .conftest import HUB_DB, ctx_for

pytestmark = HUB_DB

ADMIN = "hub_admin"


@pytest.fixture
def ana(make_user):
    """Ana's account: an employee of the business who already gets in at the till with her PIN."""
    return make_user("saas:ana", role=Membership.Role.EMPLOYEE, first_name="Ana")


def as_person(role: str = ADMIN, language: str = "es"):
    return ctx_for(role, actor=f"asker-{role}", language=language)


def heard(plan: dict) -> dict:
    """What the model hears of the read it asked for."""
    return json.loads(plan["append"][0]["content"])


def linking(member: Member, user_id) -> dict:
    return call("staff.member.update", {"id": str(member.id), "user_id": str(user_id)})


@pytest.mark.parametrize("role", [Membership.Role.OWNER, Membership.Role.ADMIN, Membership.Role.MANAGER])
def test_whoever_links_records_has_the_list_of_the_accounts_in_the_assistant(catalog_of, role):
    assert "staff.account.list" in catalog_of(role, "es")


def test_a_record_asks_for_its_account_by_the_id_the_accounts_list_gives():
    for name in ("staff.member.create", "staff.member.update"):
        datum = get(name).input.model_json_schema()["properties"]["user_id"]
        assert "staff.account.list" in datum["description"], name


@pytest.mark.parametrize("language", ["es", "en"])
def test_the_card_of_a_new_record_names_the_account_it_links(ana, language):
    card = cards.card(
        get("staff.member.create"),
        {"first_name": "Ana", "last_name": "Martín", "user_id": str(ana.person.id)},
        language,
        as_person(language=language),
    )
    assert [field["value"] for field in card["fields"] if field["name"] == "user_id"] == ["Ana"]


