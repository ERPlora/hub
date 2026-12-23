"""STAFF-F03 before a person's first day: whoever accepted their invitation on erplora.com and has not entered the
business yet has an account a record can hang from, and the link is theirs once they enter.

erplora.com's photo names them, as Employees lists them («Not entered yet»); their role in control only exists after
their first entry."""

import uuid

import pytest
from django.contrib.auth import get_user_model
from live.context import system_context
from live.errors import InvalidPayload
from live.operations import get

from apps.staff.queries.accounts import list_accounts
from apps.staff.queries.reads import own_member
from apps.staff.schemas.accounts import AccountListIn
from base.models import HubUser, Membership
from base.registry import REGISTRY_SCOPE
from base.services import hub_registry
from base.services.sessions import ensure_hub_user
from base.tenancy.tests import hubs
from base.tests.test_assistant_yes_for_its_card import turn_as
from base.tests.test_hub_users import photo
from base.tests.test_services_assistant import call

from .conftest import HUB_DB, A, B, ctx_for, make_member

pytestmark = HUB_DB

OLGA = (uuid.UUID("0199c4b0-0000-7000-8000-00000000c0c0"), "Olga", "olga@example.com", "hub_owner")
EVA = (uuid.UUID("0199c4b0-0000-7000-8000-00000000d0d0"), "Eva", "eva@example.com", "hub_employee")
LEO = (uuid.UUID("0199c4b0-0000-7000-8000-00000000e0e0"), "Leo", "leo@example.com", "hub_employee")


def erplora_says(version: int, *members, **business) -> None:
    hub_registry.hub_state_apply(system_context(REGISTRY_SCOPE), photo(version, *members, **business))


def listed(**params) -> list[str]:
    return [row.name for row in list_accounts(ctx_for(), AccountListIn(**params)).rows]


def person(member) -> HubUser:
    return HubUser.objects.get(username=f"saas:{member[0]}")


def link(record, user_id):
    update = get("staff.member.update")
    return update(ctx_for(), update.input.model_validate({"id": str(record.id), "user_id": str(user_id)}))


@pytest.fixture
def invited():
    """The business's team as erplora.com says it: only Olga, the owner, has entered."""
    olga = get_user_model().objects.create_user(username=f"saas:{OLGA[0]}", first_name="Olga", email=OLGA[2])
    Membership.objects.create(user=olga, host=A.key, role=OLGA[3])
    erplora_says(1, OLGA, EVA, LEO)


def test_whoever_has_not_entered_yet_is_among_the_accounts(invited):
    assert listed() == ["Eva", "Leo", "Olga"]
    assert listed(search="ev") == ["Eva"]
    # The one a record hangs from, to name it when the record is opened again.
    assert listed(user_id=person(EVA).pk) == ["Eva"]


def test_the_link_made_before_their_first_entry_is_theirs_once_they_enter(invited):
    record = make_member("Eva", "Martín")
    link(record, person(EVA).pk)

    eva = get_user_model().objects.create_user(username=f"saas:{EVA[0]}", first_name="Eva", email=EVA[2])
    Membership.objects.create(user=eva, host=A.key, role=EVA[3])
    ensure_hub_user(eva)

    assert own_member(ctx_for("hub_employee", actor=eva)) == record


def test_whoever_left_before_entering_is_not_an_account(invited):
    eva = person(EVA).pk
    erplora_says(2, OLGA, LEO)

    assert listed() == ["Leo", "Olga"]
    with pytest.raises(InvalidPayload) as refused:
        link(make_member("Eva", "Martín"), eva)
    assert set(refused.value.fields) == {"user_id"}


def test_another_business_s_invited_people_are_not_accounts_of_this_one(invited, hub_b):
    noa = (uuid.UUID("0199c4b0-0000-7000-8000-00000000f0f0"), "Noa", "noa@example.com", "hub_employee")
    erplora_says(1, OLGA, noa, hub_id=hubs.HUB_B_ID, slug=B.key)

    assert listed() == ["Eva", "Leo", "Olga"]


def test_the_assistant_s_card_names_the_account_of_whoever_has_not_entered_yet(invited):
    record = make_member("Eva", "Martín")
    asker = ctx_for(actor="asker", language="es")

    plan = turn_as(asker, call("staff.member.update", {"id": str(record.id), "user_id": str(person(EVA).pk)}))

    assert {field["name"]: field["value"] for field in plan["confirm"]["fields"]} == {"id": "Eva Martín", "user_id": "Eva"}
