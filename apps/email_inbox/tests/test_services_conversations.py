"""The team's work on a conversation: reading it (EMAIL_INBOX-F09), moving it between «Important» and «Other» once or
for good for its sender (F07), assigning it (F15), its status (F16) and its customer card (F18). Each one says what
happened in the outbox, with ids only; none of them touches the mailbox."""

import pytest
from django.utils import timezone
from live.errors import Conflict, InvalidPayload, NotFound, PermissionDenied

from apps.customer.models import Customer
from apps.email_inbox.models import Conversation, SenderRule

from .conftest import HUB_DB, NOW, as_person, events, make_account, make_conversation, make_message, run

pytestmark = HUB_DB


@pytest.fixture
def team(make_user):
    """Luis (employee) and Marta (employee) answer citas@; Sara (manager) too; Diego only info@."""
    luis = make_user("luis", first_name="Luis")
    marta = make_user("marta", first_name="Marta", last_name="Ruiz")
    sara = make_user("sara", first_name="Sara", role="hub_manager")
    diego = make_user("diego", first_name="Diego")
    citas = make_account("citas@salon.example", people=(luis.person, marta.person, sara.person))
    make_account("info@salon.example", people=(diego.person,))
    ana = make_conversation(citas, "ana@cliente.example", contact_name="Ana", unread_count=3, last_message_at=NOW)
    return {"luis": luis, "marta": marta, "sara": sara, "diego": diego, "citas": citas, "ana": ana}


def fresh(conversation: Conversation) -> Conversation:
    return Conversation.objects.get(pk=conversation.pk)


def ids(conversation: Conversation, **more) -> dict:
    return {"id": str(conversation.id), "account_id": str(conversation.account_id), **more}


# ── F09 Read ──────────────────────────────────────────────────────────────────────────────────────────────────────────


def test_opening_it_leaves_it_read_for_the_whole_team_once(team):
    out = run("email_inbox.conversation.mark_read", {"id": str(team["ana"].id)}, as_person(team["luis"]))
    assert (out.unread_count, fresh(team["ana"]).unread_count) == (0, 0)
    run("email_inbox.conversation.mark_read", {"conversation": "Ana"}, as_person(team["marta"]))
    assert events("email_inbox.conversation.read") == [ids(team["ana"])]


def test_nothing_is_done_on_a_conversation_out_of_reach(team):
    for name, payload in (
        ("email_inbox.conversation.mark_read", {}),
        ("email_inbox.conversation.set_status", {"status": "closed"}),
        ("email_inbox.conversation.move", {"view": "other"}),
        ("email_inbox.conversation.assign", {"assignee": "me"}),
        ("email_inbox.conversation.link_customer", {"create": True}),
    ):
        with pytest.raises(NotFound) as excinfo:
            run(name, {"id": str(team["ana"].id), **payload}, as_person(team["diego"], role="hub_owner"))
        assert excinfo.value.code == "email_inbox.no_access", name
    assert fresh(team["ana"]).unread_count == 3


# ── F15 Assign ────────────────────────────────────────────────────────────────────────────────────────────────────────


def assign(user, payload: dict, role: str = "hub_employee", conversation: str = "Ana"):
    return run("email_inbox.conversation.assign", {"conversation": conversation, **payload}, as_person(user, role=role))


def test_an_employee_takes_a_free_conversation_and_lets_it_go(team):
    out = assign(team["luis"], {"assignee": "me"})
    assert (out.assigned_to_id, out.assigned_to_name) == (team["luis"].person.id, "Luis")
    assert assign(team["luis"], {"unassign": True}).assigned_to_id is None
    assert events("email_inbox.conversation.assigned") == [
        ids(team["ana"], assigned_to_id=str(team["luis"].person.id)),
        ids(team["ana"], assigned_to_id=None),
    ]


def test_an_employee_neither_takes_it_from_somebody_nor_gives_it_to_somebody(team):
    assign(team["marta"], {"assignee": "me"})
    with pytest.raises(Conflict) as taken:
        assign(team["luis"], {"assignee": "me"})
    assert (taken.value.code, str(taken.value)) == (
        "email_inbox.already_assigned",
        "This conversation is already with Marta Ruiz.",
    )
    assign(team["marta"], {"unassign": True})
    with pytest.raises(PermissionDenied) as given:
        assign(team["luis"], {"assignee": "Marta"})
    assert str(given.value) == "You may only assign conversations to yourself."


def test_a_manager_assigns_anybody_with_access_and_her_assign_to_me_takes_it_from_nobody(team):
    assert assign(team["sara"], {"assignee": "marta ruiz"}, role="hub_manager").assigned_to_name == "Marta Ruiz"
    assert assign(team["sara"], {"assignee_id": str(team["luis"].person.id)}, role="hub_manager").assigned_to_name == "Luis"
    with pytest.raises(Conflict):
        assign(team["sara"], {"assignee": "me", "only_if_unassigned": True}, role="hub_manager")
    assert fresh(team["ana"]).assigned_to_id == team["luis"].person.id


def test_assigning_writes_down_who_gave_it_and_when_and_unassigning_forgets_both(team):
    before = timezone.now()
    assign(team["luis"], {"assignee": "me"})
    taken = fresh(team["ana"])
    assert (taken.assigned_to_id, taken.assigned_by_id) == (team["luis"].person.id, team["luis"].person.id)
    assert before <= taken.assigned_at <= timezone.now()

    assign(team["sara"], {"assignee": "Marta"}, role="hub_manager")
    given = fresh(team["ana"])
    assert (given.assigned_to_id, given.assigned_by_id) == (team["marta"].person.id, team["sara"].person.id)

    assign(team["sara"], {"unassign": True}, role="hub_manager")
    let_go = fresh(team["ana"])
    assert (let_go.assigned_to_id, let_go.assigned_by_id, let_go.assigned_at) == (None, None, None)


def test_only_somebody_with_access_to_the_account_is_assigned(team):
    with pytest.raises(InvalidPayload) as refused:
        assign(team["sara"], {"assignee": "Diego"}, role="hub_manager")
    assert refused.value.fields == {"assignee": "Diego has no access to this email account."}
    assert fresh(team["ana"]).assigned_to_id is None


def test_nobody_of_that_name_is_said_on_the_assignee(team):
    with pytest.raises(InvalidPayload) as refused:
        assign(team["sara"], {"assignee": "Nadia"}, role="hub_manager")
    assert set(refused.value.fields) == {"assignee"}


# ── F16 Status ────────────────────────────────────────────────────────────────────────────────────────────────────────


def test_the_status_changes_and_is_told_once(team):
    out = run("email_inbox.conversation.set_status", {"conversation": "Ana", "status": "closed"}, as_person(team["luis"]))
    assert (out.status, fresh(team["ana"]).status) == ("closed", "closed")
    run("email_inbox.conversation.set_status", {"conversation": "Ana", "status": "closed"}, as_person(team["luis"]))
    assert events("email_inbox.conversation.status_changed") == [ids(team["ana"], status="closed")]


# ── F07 Move ──────────────────────────────────────────────────────────────────────────────────────────────────────────


def move(user, payload: dict):
    return run("email_inbox.conversation.move", {"conversation": "Ana", **payload}, as_person(user))


def test_moving_it_once_leaves_no_choice_for_its_sender(team):
    assert move(team["luis"], {"view": "other"}).view == "other"
    assert fresh(team["ana"]).view == "other"
    assert not SenderRule.objects.exists()
    assert events("email_inbox.conversation.moved") == [ids(team["ana"], view="other")]


def test_moving_it_for_good_keeps_the_choice_for_its_sender_in_that_account(team):
    make_message(team["ana"], from_address="Ana.Lopez@Cliente.example")
    move(team["luis"], {"view": "other", "always": True})
    rule = SenderRule.objects.get()
    assert (rule.account_id, rule.sender, rule.view, rule.created_by_id) == (
        team["citas"].id,
        "ana.lopez@cliente.example",
        "other",
        team["luis"].person.id,
    )
    run("email_inbox.conversation.move", {"id": str(team["ana"].id), "view": "important", "always": True}, as_person(team["marta"]))
    assert list(SenderRule.objects.values_list("view", flat=True)) == ["important"]


def test_without_an_email_of_theirs_the_sender_is_the_contact(team):
    move(team["luis"], {"view": "other", "always": True})
    assert SenderRule.objects.get().sender == "ana@cliente.example"


# ── F18 Customer card ─────────────────────────────────────────────────────────────────────────────────────────────────


def link(user, payload: dict, conversation: str = "Ana"):
    return run("email_inbox.conversation.link_customer", {"conversation": conversation, **payload}, as_person(user))


def test_it_is_joined_to_a_card_named_by_id_or_by_name_and_unlinked(team):
    card = run("customer.customer.create", {"name": "Ana López", "email": "ana.lopez@otro.example"})
    out = link(team["luis"], {"customer": "Ana López"})
    assert (out.customer_id, out.customer_name, out.display_name) == (card.id, "Ana López", "Ana López")
    assert link(team["luis"], {"unlink": True}, conversation="Ana").customer_id is None
    assert link(team["luis"], {"customer_id": str(card.id)}).customer_id == card.id
    assert events("email_inbox.conversation.customer_linked") == [
        ids(team["ana"], customer_id=str(card.id)),
        ids(team["ana"], customer_id=None),
        ids(team["ana"], customer_id=str(card.id)),
    ]


def test_a_card_is_created_with_the_sender_s_name_and_address_from_email(team):
    out = link(team["luis"], {"create": True})
    card = Customer.objects.get(pk=out.customer_id)
    assert (card.name, card.email, card.source) == ("Ana", "ana@cliente.example", "email")


def test_a_nameless_sender_s_card_takes_the_address_as_its_name(team):
    make_conversation(team["citas"], "nadie@cliente.example", subject="Consulta", last_message_at=NOW)
    out = link(team["luis"], {"create": True}, conversation="nadie@cliente.example")
    assert Customer.objects.get(pk=out.customer_id).name == "nadie@cliente.example"


def test_customers_reasons_are_said_as_they_are(team):
    bad = make_conversation(team["citas"], "not-an-address", contact_name="Raro", last_message_at=NOW)
    with pytest.raises(InvalidPayload) as refused:
        link(team["luis"], {"create": True}, conversation="Raro")
    assert "email" in refused.value.fields
    assert fresh(bad).customer_id is None
