"""Who reaches which account: the one rule every operation, live query and the business's mail asks. A person reaches
the accounts whose access list has them, whatever their role; an API key, those of whoever made it; the platform (the
worker, the reactions), every account; nobody, none. Out of reach is the same answer as not existing."""

import pytest
from live.context import OperationContext, system_context
from live.errors import NotFound

from apps.email_inbox.queries import access
from apps.email_inbox.tests.conftest import A, HUB_DB, as_person, make_account, make_conversation
from base.api_keys import KeyCaller

pytestmark = HUB_DB


@pytest.fixture
def team(make_user):
    """Marta sees citas@; Diego sees info@; the owner sees none until she gives herself access."""
    marta, diego, owner = make_user("marta"), make_user("diego"), make_user("lucia", role="owner")
    citas = make_account("citas@salon.example", people=(marta.person,))
    info = make_account("info@salon.example", people=(diego.person,))
    return {"marta": marta, "diego": diego, "owner": owner, "citas": citas, "info": info}


def key_of(username: str) -> OperationContext:
    caller = KeyCaller(key_id="k1", name="Agenda", prefix="erpk_live_ab", owner=username)
    return OperationContext(scope=A, actor=caller, permissions=frozenset({"email_inbox.view"}))


def test_a_person_reaches_only_the_accounts_she_was_given(team):
    assert list(access.accounts_of(as_person(team["marta"]))) == [team["citas"]]
    assert list(access.accounts_of(as_person(team["diego"]))) == [team["info"]]


def test_the_owner_has_no_account_until_she_gives_herself_access(team):
    owner = as_person(team["owner"], role="hub_owner")
    assert list(access.accounts_of(owner)) == []
    team["info"].access.create(person=team["owner"].person)
    assert list(access.accounts_of(owner)) == [team["info"]]


def test_an_api_key_reaches_what_its_maker_reaches(team):
    assert list(access.accounts_of(key_of(team["marta"].username))) == [team["citas"]]
    assert list(access.accounts_of(key_of(""))) == []


def test_the_platform_reaches_every_account_and_nobody_none(team):
    assert list(access.accounts_of(system_context(A))) == [team["citas"], team["info"]]
    nobody = OperationContext(scope=A, actor=None, permissions=frozenset({"email_inbox.view"}))
    assert list(access.accounts_of(nobody)) == []


def test_an_account_out_of_reach_is_answered_as_one_that_does_not_exist(team):
    marta = as_person(team["marta"])
    assert access.account(marta, team["citas"].pk) == team["citas"]
    with pytest.raises(NotFound) as excinfo:
        access.account(marta, team["info"].pk)
    assert excinfo.value.code == "email_inbox.no_access"
    with pytest.raises(NotFound) as gone:
        access.account(marta, "0190f0e2-7c4a-7d1e-8f00-0000000000ff")
    assert (gone.value.code, str(gone.value)) == (excinfo.value.code, str(excinfo.value))


def test_a_conversation_is_reached_through_its_account(team):
    mine = make_conversation(team["citas"], "ana@cliente.example")
    theirs = make_conversation(team["info"], "luis@cliente.example")
    marta = as_person(team["marta"])
    assert list(access.conversations_of(marta)) == [mine]
    assert access.conversation(marta, mine.pk) == mine
    with pytest.raises(NotFound) as excinfo:
        access.conversation(marta, theirs.pk)
    assert excinfo.value.code == "email_inbox.no_access"


def test_who_may_be_given_a_conversation_are_those_with_access_to_its_account(team):
    team["citas"].access.create(person=team["diego"].person)
    assert access.has_access(team["citas"], team["diego"].person) is True
    assert access.has_access(team["info"], team["marta"].person) is False
