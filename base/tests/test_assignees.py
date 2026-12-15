"""Who a shared inbox's conversation goes to, as the WhatsApp and the email inboxes both assign: the person a request
names among the business's team (by id, «me», or as a colleague reads them), and whether the caller may give it to
them — without the permission to assign, one only takes a free conversation or lets one's own go, and «only if
unassigned» never takes it from anybody."""

from types import SimpleNamespace

import datetime as dt

import pytest
from django.contrib.auth import get_user_model
from live.context import OperationContext, system_context
from live.errors import Conflict, InvalidPayload, PermissionDenied

from base.models import HubUser, Membership
from base.queries.people import hub_user_of, team
from base.services.assignees import assignee, check_assignment, give, said_assignee
from base.services.sessions import ensure_hub_user
from base.tenancy.tests.business import A, B, HUB_DB, in_business_a

__all__ = ["in_business_a"]

pytestmark = HUB_DB

CODE = "inbox.already_assigned"


def person(username: str, *, host=A.key, first_name: str = "", **fields) -> HubUser:
    user = get_user_model().objects.create_user(username=username, password="pw", first_name=first_name, **fields)
    if host is not None:
        Membership.objects.create(user=user, host=host, role=Membership.Role.EMPLOYEE)
    hub_user = ensure_hub_user(user)
    hub_user.account = user
    return hub_user


def ctx_of(who, *permissions: str) -> OperationContext:
    return OperationContext(scope=A, actor=who, permissions=frozenset(permissions))


@pytest.fixture
def staff(db):
    luis = person("luis", first_name="Luis")
    marta = person("marta", first_name="Marta", last_name="Ruiz", email="marta@example.com")
    return {"luis": luis, "marta": marta}


def named(ctx, reference=None, assignee_id=None, unassign=False):
    return assignee(ctx, assignee_id=assignee_id, reference=reference, unassign=unassign)


def test_the_team_is_who_has_a_membership_of_this_business_and_is_still_active(staff):
    outsider = person("olga", host=B.key)
    gone = person("gael")
    HubUser.objects.filter(pk=gone.pk).update(is_active=False)
    assert set(team(ctx_of(staff["luis"].account))) == {staff["luis"], staff["marta"]}
    assert outsider not in team(ctx_of(staff["luis"].account))


def test_a_person_is_named_by_id_by_me_or_as_a_colleague_reads_them(staff):
    ctx = ctx_of(staff["luis"].account)
    assert named(ctx, assignee_id=staff["marta"].pk) == staff["marta"]
    assert named(ctx, "me") == staff["luis"]
    for said in ("Marta Ruiz", "MARTA", "marta", "marta@example.com"):
        assert named(ctx, said) == staff["marta"], said
    assert named(ctx, unassign=True) is None


@pytest.mark.parametrize("said", ["Nadia", "Mar"])
def test_a_name_of_nobody_in_the_team_is_refused_on_the_assignee(staff, said):
    with pytest.raises(InvalidPayload) as refused:
        named(ctx_of(staff["luis"].account), said)
    assert set(refused.value.fields) == {"assignee"}


def test_two_people_of_one_name_are_asked_apart(staff):
    person("marta2", first_name="Marta")
    with pytest.raises(InvalidPayload) as several:
        named(ctx_of(staff["luis"].account), "Marta")
    assert "Several people" in several.value.fields["assignee"]


def test_somebody_of_another_business_or_no_person_is_refused(staff):
    outsider = person("olga", host=B.key)
    with pytest.raises(InvalidPayload):
        named(ctx_of(staff["luis"].account), assignee_id=outsider.pk)
    with pytest.raises(InvalidPayload) as nobody:
        named(system_context(A), "me")
    assert nobody.value.fields["assignee"] == "Only a person can be assigned a conversation."


def test_a_read_finds_me_by_the_callers_own_row_and_makes_nobody(staff):
    """A read runs READ ONLY: it finds «me» with ``hub_user_of``, never by making the caller's row as a write does
    (``acting_hub_user``); a person who has no row yet is nobody it can name."""
    luis = ctx_of(staff["luis"].account)
    assert assignee(luis, assignee_id=None, reference="me", unassign=False, caller=hub_user_of) == staff["luis"]
    newcomer = get_user_model().objects.create_user(username="nadia", password="pw")
    Membership.objects.create(user=newcomer, host=A.key, role=Membership.Role.EMPLOYEE)
    with pytest.raises(InvalidPayload) as nobody:
        assignee(ctx_of(newcomer), assignee_id=None, reference="me", unassign=False, caller=hub_user_of)
    assert nobody.value.fields["assignee"] == "Only a person can be assigned a conversation."
    assert not HubUser.objects.filter(username="nadia").exists()
    # A write makes it: whoever entered before their row existed takes the conversation as themselves.
    assert assignee(ctx_of(newcomer), assignee_id=None, reference="me", unassign=False).username == "nadia"


def test_what_a_card_says_of_the_person_said_is_their_name_as_a_colleague_reads_it(staff):
    """The read an inbox's card names the person with: by id, by name or «me», read as the team shows them, without
    making anybody's row; nobody when nobody is said."""
    luis = ctx_of(staff["luis"].account)
    marta = {"id": staff["marta"].pk, "name": "Marta Ruiz"}
    assert said_assignee(luis, None, "marta@example.com") == marta
    assert said_assignee(luis, staff["marta"].pk, None) == marta
    assert said_assignee(luis, None, "me") == {"id": staff["luis"].pk, "name": "Luis"}
    assert said_assignee(luis, None, "") == {"id": None, "name": ""}
    newcomer = get_user_model().objects.create_user(username="nadia", password="pw")
    Membership.objects.create(user=newcomer, host=A.key, role=Membership.Role.EMPLOYEE)
    with pytest.raises(InvalidPayload):
        said_assignee(ctx_of(newcomer), None, "me")
    assert not HubUser.objects.filter(username="nadia").exists()


def row(assigned: HubUser | None) -> SimpleNamespace:
    return SimpleNamespace(assigned_to=assigned, assigned_to_id=assigned.pk if assigned else None)


def check(ctx, current, target, *, only_if_unassigned=False):
    check_assignment(ctx, row(current), target.pk if target else None, inbox="inbox", only_if_unassigned=only_if_unassigned)


def test_without_the_permission_one_takes_a_free_conversation_or_lets_one_s_own_go(staff):
    luis = ctx_of(staff["luis"].account)
    check(luis, None, staff["luis"])
    check(luis, staff["luis"], None)
    with pytest.raises(Conflict) as taken:
        check(luis, staff["marta"], staff["luis"])
    assert (taken.value.code, str(taken.value)) == (CODE, "This conversation is already with Marta Ruiz.")
    with pytest.raises(PermissionDenied) as given:
        check(luis, None, staff["marta"])
    assert str(given.value) == "You may only assign conversations to yourself."


def test_with_it_one_reassigns_but_only_if_unassigned_never_takes_it_from_anybody(staff):
    manager = ctx_of(staff["luis"].account, "inbox.assign")
    check(manager, staff["marta"], staff["luis"])
    check(manager, None, staff["marta"])
    check(manager, staff["marta"], staff["marta"], only_if_unassigned=True)
    with pytest.raises(Conflict) as taken:
        check(manager, staff["marta"], staff["luis"], only_if_unassigned=True)
    assert taken.value.code == CODE


AT = dt.datetime(2026, 10, 15, 10, 0, tzinfo=dt.UTC)


def test_giving_it_writes_down_who_gave_it_and_when_and_letting_it_go_forgets_both(staff):
    conversation = SimpleNamespace()
    fields = give(ctx_of(staff["luis"].account), conversation, staff["marta"], at=AT)
    assert fields == ("assigned_to", "assigned_by", "assigned_at")
    assert (conversation.assigned_to, conversation.assigned_by, conversation.assigned_at) == (staff["marta"], staff["luis"], AT)

    give(ctx_of(staff["luis"].account), conversation, None, at=AT)
    assert (conversation.assigned_to, conversation.assigned_by, conversation.assigned_at) == (None, None, None)


def test_given_by_the_platform_or_a_key_nobody_is_written_down_as_the_giver(staff):
    conversation = SimpleNamespace()
    give(system_context(A), conversation, staff["marta"], at=AT)
    assert (conversation.assigned_to, conversation.assigned_by, conversation.assigned_at) == (staff["marta"], None, AT)
