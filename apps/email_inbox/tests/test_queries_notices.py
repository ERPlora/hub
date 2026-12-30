"""What the email inbox tells a person: the customer emails waiting for an answer (EMAIL_INBOX-F05) and the
conversations somebody else assigned to them (F15), for the bell and the device. Only «Important» counts and only the
accounts the person sees; a new email of an assigned conversation is told only to whoever has it, one of an unassigned
conversation to everyone who sees its account; whoever does not see the customers' contact details reads the address
masked."""

import dataclasses
import datetime as dt

import pytest
from django.utils import timezone
from live.errors import PermissionDenied
from live.operations import get

from apps.email_inbox.models import AccountAccess, Conversation, Message
from base import assistant
from base.sensitive import VIEW_CUSTOMER_CONTACT

from .conftest import HUB_DB, as_person, ctx_for, make_account, make_conversation, run, system

pytestmark = HUB_DB

INBOUND = Message.Direction.INBOUND


NOTICE_READS = (
    "email_inbox.conversation.count_awaiting_reply",
    "email_inbox.conversation.notices",
    "email_inbox.conversation.count_assigned",
    "email_inbox.conversation.assigned_notices",
)


@pytest.mark.parametrize("name", NOTICE_READS)
def test_the_bell_and_device_reads_are_tools_and_no_route_of_the_api(name):
    op = get(name)
    assert (assistant.tools.is_tool(op), op.expose_api) == (True, False)


def ago(minutes: int) -> dt.datetime:
    return timezone.now() - dt.timedelta(minutes=minutes)


def waiting(account, contact: str, minutes_ago: int = 5, **fields) -> Conversation:
    """An open conversation whose last email, ``minutes_ago``, is the customer's."""
    values = {
        "contact_name": contact.split("@")[0].capitalize(),
        "last_message_direction": INBOUND,
        "last_inbound_at": ago(minutes_ago),
        "last_message_at": ago(minutes_ago),
        "last_message_subject": f"Re: {contact}",
        **fields,
    }
    return make_conversation(account, contact, **values)


@pytest.fixture
def team(make_user):
    """Luis and Marta (employees) and Sara (manager) see citas@; Diego only info@."""
    luis = make_user("luis", first_name="Luis")
    marta = make_user("marta", first_name="Marta")
    sara = make_user("sara", first_name="Sara", role="hub_manager")
    diego = make_user("diego", first_name="Diego")
    citas = make_account("citas@salon.example", people=(luis.person, marta.person, sara.person))
    info = make_account("info@salon.example", people=(diego.person,))
    return {"luis": luis, "marta": marta, "sara": sara, "diego": diego, "citas": citas, "info": info}


def give(team, conversation: Conversation, to: str, by: str = "sara") -> None:
    payload = {"id": str(conversation.id)}
    payload |= {"assignee": "me"} if to == by else {"assignee_id": str(team[to].person.id)}
    run("email_inbox.conversation.assign", payload, as_person(team[by], role="hub_manager"))


def count(name: str, user) -> int:
    return run(f"email_inbox.conversation.{name}", {}, as_person(user)).count


def told(name: str, user, params=None, ctx=None) -> list[dict]:
    rows = run(f"email_inbox.conversation.{name}", params or {}, ctx or as_person(user))
    return rows.model_dump(mode="json")["rows"]


# ── A customer's email waiting for an answer (EMAIL_INBOX-F05) ─────────────────────────────────────────────────────────


def test_the_bell_counts_the_customer_emails_waiting_in_important_of_the_accounts_one_sees(team):
    citas = team["citas"]
    waiting(citas, "ana@cliente.example")
    waiting(citas, "boletin@tienda.example", view="other")
    waiting(citas, "carla@cliente.example", last_message_direction=Message.Direction.OUTBOUND)
    waiting(citas, "dora@cliente.example", status=Conversation.Status.PENDING)
    give(team, waiting(citas, "eva@cliente.example"), "marta")
    waiting(team["info"], "fina@cliente.example")

    # Newsletters (Other), answered (Carla) and pending (Dora) wait for nobody; Eva is Marta's, but the bell is the
    # team's list.
    assert count("count_awaiting_reply", team["luis"]) == 2
    assert count("count_awaiting_reply", team["diego"]) == 1


def test_the_device_is_told_of_each_email_left_waiting_nobody_has_or_one_s_own(team):
    citas = team["citas"]
    ana = waiting(citas, "ana@cliente.example", minutes_ago=5, last_message_subject="Cena de empresa")
    eva = waiting(citas, "eva@cliente.example", minutes_ago=30)
    give(team, eva, "marta")
    Conversation.objects.filter(pk=eva.pk).update(assigned_at=ago(60))
    waiting(citas, "boletin@tienda.example", view="other")
    waiting(citas, "vieja@cliente.example", minutes_ago=25 * 60)
    waiting(team["info"], "fina@cliente.example")

    [row] = told("notices", team["luis"])
    assert (row["id"], row["display_name"], row["subject"]) == (str(ana.id), "Ana", "Cena de empresa")
    assert dt.datetime.fromisoformat(row["at"]) == ana.last_inbound_at
    # Eva wrote after she was given to Marta: only Marta hears it.
    assert [row["display_name"] for row in told("notices", team["marta"])] == ["Ana", "Eva"]
    assert [row["display_name"] for row in told("notices", team["diego"])] == ["Fina"]
    since = ago(26 * 60).isoformat()
    assert [row["display_name"] for row in told("notices", team["luis"], {"since": since})] == ["Ana", "Vieja"]
    assert len(told("notices", team["luis"], {"since": since, "limit": 1})) == 1


def test_an_email_written_before_the_conversation_was_given_is_told_by_the_assignment_only(team):
    eva = waiting(team["citas"], "eva@cliente.example", minutes_ago=5)
    give(team, eva, "marta")
    assert told("notices", team["marta"]) == []
    assert [row["id"] for row in told("assigned_notices", team["marta"])] == [str(eva.id)]


def test_whoever_does_not_see_the_contact_reads_the_address_masked(team):
    waiting(team["citas"], "zoe.ruiz@gmail.com", contact_name="")
    ctx = as_person(team["luis"])
    hidden = dataclasses.replace(ctx, permissions=ctx.permissions - {VIEW_CUSTOMER_CONTACT})
    assert [row["display_name"] for row in told("notices", team["luis"])] == ["zoe.ruiz@gmail.com"]
    assert [row["display_name"] for row in told("notices", team["luis"], ctx=hidden)] == ["z•••@gmail.com"]


def read_from_the_mailbox(account, uid: int, minutes_ago: int, **fields) -> None:
    """The Hub reads, now, an email Ana dated ``minutes_ago``: a mailbox is read every few minutes, so its date may come
    before something the team did meanwhile."""
    email = {
        "uid": uid,
        "message_id": f"m{uid}@cliente.example",
        "from_address": "ana@cliente.example",
        "from_name": "Ana",
        "to": [{"address": account.address, "name": ""}],
        "subject": "Cena de empresa",
        "sent_at": ago(minutes_ago).isoformat(),
        "text": "¿Tenéis mesa para doce?",
        **fields,
    }
    payload = {"account_id": str(account.id), "folder": "inbox", "name": "INBOX", "uidvalidity": 7, "last_uid": uid}
    system("email_inbox.message.store", {**payload, "emails": [email]})


def test_an_email_the_hub_reads_after_the_assignment_is_told_to_whoever_has_it_though_dated_before(team):
    citas = team["citas"]
    read_from_the_mailbox(citas, 1, minutes_ago=30)
    ana = Conversation.objects.get()
    give(team, ana, "luis")
    # Ana wrote three minutes ago, before Sara gave the conversation to Luis; the Hub read her email only now.
    read_from_the_mailbox(citas, 2, minutes_ago=3, in_reply_to="m1@cliente.example")

    [row] = told("notices", team["luis"])
    assert row["id"] == str(ana.id)
    assert dt.datetime.fromisoformat(row["at"]) == Conversation.objects.get().last_inbound_at
    assert told("notices", team["marta"]) == []
    # The device asks for what came since it last asked: an email read late is not lost because of its date.
    assert [row["id"] for row in told("notices", team["luis"], {"since": ago(1).isoformat()})] == [str(ana.id)]


def test_a_conversation_read_before_its_arrival_was_written_down_goes_by_the_emails_date(team):
    eva = waiting(team["citas"], "eva@cliente.example", minutes_ago=5)
    give(team, eva, "marta")
    Conversation.objects.filter(pk=eva.pk).update(assigned_at=ago(10), last_inbound_stored_at=None)
    assert [row["id"] for row in told("notices", team["marta"])] == [str(eva.id)]
    assert [row["id"] for row in told("notices", team["marta"], {"since": ago(6).isoformat()})] == [str(eva.id)]
    assert told("notices", team["marta"], {"since": ago(4).isoformat()}) == []


# ── What somebody else assigned to a person (EMAIL_INBOX-F15) ──────────────────────────────────────────────────────────


def test_the_bell_counts_what_somebody_else_assigned_to_the_person_still_waiting(team):
    citas = team["citas"]
    give(team, waiting(citas, "ana@cliente.example"), "luis")
    give(team, waiting(citas, "bea@cliente.example", last_message_direction=Message.Direction.OUTBOUND), "luis")
    give(team, waiting(citas, "carla@cliente.example", view="other"), "luis")
    give(team, waiting(citas, "dora@cliente.example"), "luis", by="luis")
    give(team, waiting(citas, "eva@cliente.example"), "marta")

    # Answered (Bea), in Other (Carla), taken by Luis himself (Dora) or Marta's (Eva): only Ana counts.
    assert count("count_assigned", team["luis"]) == 1
    assert count("count_assigned", team["sara"]) == 0
    # Out of reach once Luis no longer sees the account.
    AccountAccess.objects.filter(account=citas, person=team["luis"].person).delete()
    assert count("count_assigned", team["luis"]) == 0


def test_the_device_is_told_each_assignment_by_somebody_else_and_again_when_given_again(team):
    citas = team["citas"]
    ana = waiting(citas, "ana@cliente.example", last_message_subject="Cena de empresa")
    give(team, ana, "luis")
    give(team, waiting(citas, "bea@cliente.example"), "luis", by="luis")
    give(team, waiting(citas, "carla@cliente.example", view="other"), "luis")
    old = waiting(citas, "vieja@cliente.example")
    give(team, old, "luis")
    Conversation.objects.filter(pk=old.pk).update(assigned_at=ago(25 * 60))

    [row] = told("assigned_notices", team["luis"])
    assert (row["id"], row["display_name"], row["subject"]) == (str(ana.id), "Ana", "Cena de empresa")
    first = row["at"]
    give(team, ana, "marta")
    give(team, ana, "luis")
    assert [row["at"] for row in told("assigned_notices", team["luis"])] != [first]
    assert len(told("assigned_notices", team["luis"], {"since": ago(26 * 60).isoformat()})) == 2
    assert told("assigned_notices", team["sara"]) == []


def test_what_it_tells_is_read_by_whoever_may_read_the_inbox():
    for name in ("count_awaiting_reply", "notices", "count_assigned", "assigned_notices"):
        with pytest.raises(PermissionDenied):
            run(f"email_inbox.conversation.{name}", {}, ctx_for("nobody"))
