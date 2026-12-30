"""What a person does in the inbox beyond its conversations, asked of the assistant (EMAIL_INBOX-F19): moving an email to a
conversation of its own and back, reading the mailboxes now, one's drafts and what the bell says. Each write shows its
card first, naming what it touches as the inbox does, and whoever has no access to an account gets nothing of it here
either."""

import dataclasses
import datetime as dt
import json
import uuid

import pytest
from django.utils import timezone, translation
from live.context import OperationContext
from live.operations import Hidden, get

from apps.email_inbox.models import Account, Conversation, Draft
from base import assistant
from base.models import Membership
from base.permissions import access_for
from base.sensitive import VIEW_CUSTOMER_CONTACT
from base.tests.test_assistant import named_operations
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to
from base.tests.test_services_assistant import call

from .conftest import HUB_DB, NOW, A, make_account, make_conversation, make_message

OPENED = (
    "email_inbox.account.count_rejected",
    "email_inbox.account.count_signed_out",
    "email_inbox.account.refresh",
    "email_inbox.conversation.assigned_notices",
    "email_inbox.conversation.count_assigned",
    "email_inbox.conversation.count_awaiting_reply",
    "email_inbox.conversation.notices",
    "email_inbox.draft.count_failed",
    "email_inbox.draft.failed_notices",
    "email_inbox.draft.list",
    "email_inbox.message.move_back",
    "email_inbox.message.move_to_new",
)
#: They carry a mailbox's password or its permission at Microsoft.
SECRET = (
    "email_inbox.account.connect",
    "email_inbox.account.discover",
    "email_inbox.account.microsoft_connect",
    "email_inbox.account.microsoft_sign_in",
    "email_inbox.account.update",
)


@pytest.mark.parametrize("name", OPENED)
def test_what_a_person_does_in_the_inbox_is_a_tool(name):
    assert assistant.tools.is_tool(get(name))


@pytest.mark.parametrize("name", SECRET)
def test_what_carries_a_mailboxs_password_is_hidden_as_a_secret_and_no_automation_runs_it(name):
    assert get(name).ai == Hidden(reason="secret", risk="high")


def test_each_write_says_on_its_card_what_it_does():
    said = named_operations()["es"]
    assert {name: said.get(name) for name in OPENED if get(name).kind == "command"} == {
        "email_inbox.account.refresh": "Leer el correo ahora",
        "email_inbox.message.move_back": "Devolver a su conversación",
        "email_inbox.message.move_to_new": "Mover a una conversación nueva",
    }


@pytest.fixture(autouse=True)
def spanish(english):
    """The turn in the person's language, as their request leaves it."""
    with translation.override("es"):
        yield


def asking(user) -> OperationContext:
    return OperationContext(scope=A, actor=user, permissions=access_for(user, A), language="es")


def as_model(user, name: str, **arguments) -> dict:
    return turn_as(asking(user), call(name, arguments))


def accepted(user, plan: dict) -> dict:
    return yes_to(plan, turn_of=lambda *calls, decision: turn_as(asking(user), *calls, decision=decision))


def answered(plan: dict) -> dict:
    [ran] = plan["executed"]
    assert ran["outcome"] == "ok", ran
    return json.loads(plan["append"][0]["content"])


def said(plan: dict) -> dict:
    return {field["label"]: field["value"] for field in plan["confirm"]["fields"]}


# ── Moving an email ───────────────────────────────────────────────────────────────────────────────────────────────────


@pytest.fixture
def second(lucia):
    """Another matter Lucía wrote in the same conversation."""
    return make_message(
        lucia, "m2@cliente.example", from_address="lucia@cliente.example", from_name="Lucía Ferrer",
        subject="Otra cena", sent_at=NOW,
    )


@HUB_DB
def test_moving_an_email_names_it_by_who_sent_it_when_and_its_subject_and_moves_it_after_the_yes(luis, lucia, second):
    plan = as_model(luis, "email_inbox.message.move_to_new", id=str(second.id))

    assert said(plan) == {"Correo que se mueve": "Lucía Ferrer, 15 oct 2026, 12:00: Otra cena"}
    assert Conversation.objects.count() == 1

    accepted(luis, plan)

    second.refresh_from_db()
    assert second.conversation_id != lucia.id


@HUB_DB
def test_the_only_email_of_a_conversation_is_refused_before_its_card(luis, lucia):
    plan = as_model(luis, "email_inbox.message.move_to_new", id=str(lucia.messages.get().id))
    no_card_but_the_model_hears(plan, "email_inbox.only_email")


@HUB_DB
def test_an_email_goes_back_to_the_conversation_its_card_names(luis, lucia, second):
    accepted(luis, as_model(luis, "email_inbox.message.move_to_new", id=str(second.id)))

    plan = as_model(luis, "email_inbox.message.move_back", id=str(second.id), conversation_id=str(lucia.id))

    assert said(plan) == {
        "Correo que se mueve": "Lucía Ferrer, 15 oct 2026, 12:00: Otra cena", "Vuelve a": "Lucía Ferrer",
    }
    accepted(luis, plan)
    second.refresh_from_db()
    assert second.conversation_id == lucia.id


@HUB_DB
def test_an_email_never_goes_back_to_a_conversation_of_another_account(luis, second):
    other = make_conversation(make_account("info@salon.example", people=(luis.person,)))
    plan = as_model(luis, "email_inbox.message.move_back", id=str(second.id), conversation_id=str(other.id))
    no_card_but_the_model_hears(plan, "email_inbox.no_access")


@HUB_DB
def test_the_card_never_names_an_email_of_an_account_the_person_does_not_see(make_user, second):
    plan = as_model(make_user("diego"), "email_inbox.message.move_to_new", id=str(second.id))
    no_card_but_the_model_hears(plan, "email_inbox.no_access")


@HUB_DB
def test_the_sender_is_masked_on_the_card_to_whoever_does_not_see_the_customers_contact(luis, lucia, second):
    second.from_name = ""
    second.save(update_fields=["from_name"])
    seeing = asking(luis)
    permissions = frozenset(p for p in seeing.permissions if p not in ("customer.*", VIEW_CUSTOMER_CONTACT))
    person = dataclasses.replace(seeing, permissions=permissions)

    card = turn_as(person, call("email_inbox.message.move_to_new", {"id": str(second.id)}))

    assert "lucia@cliente.example" not in json.dumps(card["confirm"])


# ── Reading the mailboxes now ─────────────────────────────────────────────────────────────────────────────────────────


@HUB_DB
def test_reading_the_mailboxes_now_asks_first_and_reads_only_ones_own(luis, citas):
    later = timezone.now() + dt.timedelta(minutes=4)
    others = make_account("info@salon.example", sync_due_at=later)
    Account.objects.filter(pk=citas.pk).update(sync_due_at=later)

    plan = as_model(luis, "email_inbox.account.refresh")
    assert plan["confirm"]["fields"] == []
    accepted(luis, plan)

    citas.refresh_from_db()
    others.refresh_from_db()
    assert citas.sync_due_at < later
    assert others.sync_due_at == later


# ── What one reads ────────────────────────────────────────────────────────────────────────────────────────────────────


@pytest.fixture
def waiting(luis, lucia, ana):
    """Lucía waits for an answer, assigned to Luis by Ana; and an email Luis scheduled was not sent."""
    Conversation.objects.filter(pk=lucia.pk).update(
        last_message_direction="inbound", last_message_at=timezone.now(), last_inbound_at=timezone.now(),
        last_message_subject="Cena", assigned_to=luis.person, assigned_by=ana.person,
        assigned_at=timezone.now() - dt.timedelta(minutes=5),
    )
    fields = {"account": lucia.account, "author": luis.person, "send_at": timezone.now(), "text": "Os esperamos"}
    Draft.objects.create(
        **fields, send_key=uuid.uuid7(), status="failed", subject="Presupuesto", error_message="Buzón lleno",
        to=[{"address": "raul@cliente.example", "name": "Raúl"}],
    )


#: Each read, what it takes and what of its answer names what waits.
READS = [
    ("email_inbox.conversation.count_awaiting_reply", {}, 1),
    ("email_inbox.conversation.count_assigned", {}, 1),
    ("email_inbox.draft.count_failed", {}, 1),
    ("email_inbox.conversation.notices", {}, ["Lucía Ferrer"]),
    ("email_inbox.conversation.assigned_notices", {}, ["Lucía Ferrer"]),
    ("email_inbox.draft.failed_notices", {}, ["Raúl"]),
    ("email_inbox.draft.list", {"scheduled": True}, ["Presupuesto"]),
]


def found(answer: dict) -> int | list[str]:
    return answer["count"] if "count" in answer else [
        row.get("display_name") or row["subject"] for row in answer["rows"]
    ]


@HUB_DB
@pytest.mark.parametrize(("name", "arguments", "expected"), READS)
def test_the_assistant_reads_what_waits_for_the_person_and_nothing_of_an_account_they_do_not_see(
    luis, make_user, waiting, name, arguments, expected
):
    diego = make_user("diego")

    assert found(answered(as_model(luis, name, **arguments))) == expected
    assert found(answered(as_model(diego, name, **arguments))) == (0 if expected == 1 else [])


@HUB_DB
@pytest.mark.parametrize("name", ["email_inbox.account.count_rejected", "email_inbox.account.count_signed_out"])
def test_only_whoever_configures_the_inbox_counts_the_accounts_to_correct(make_user, name):
    make_account(status="password_rejected", transport="graph" if name.endswith("signed_out") else "imap")

    assert answered(as_model(make_user("marta", role=Membership.Role.OWNER), name))["count"] == 1
    [refused] = as_model(make_user("diego"), name)["executed"]
    assert refused["outcome"] == "refused"
