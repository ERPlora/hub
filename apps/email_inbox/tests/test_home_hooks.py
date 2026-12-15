"""The email inbox in the Home's bell and in the device's notices, as base reads them for each person: the customer
emails waiting for an answer (EMAIL_INBOX-F05) and what somebody else assigned to the person (F15)."""

import datetime as dt

from django.utils import timezone
from live.operations import get

from apps.email_inbox.models import Message
from base.schemas.bell import BellCountersIn
from base.schemas.home import NoticeListIn

from .conftest import HUB_DB, as_person, make_account, make_conversation, run

pytestmark = HUB_DB


def bell(ctx) -> dict[str, dict]:
    counters = get("base.bell.counters")(ctx, BellCountersIn()).model_dump(mode="json")["counters"]
    return {row["key"].removeprefix("email_inbox."): row for row in counters if row["app"] == "email_inbox"}


def notices(ctx) -> dict:
    return get("base.notice.list")(ctx, NoticeListIn()).model_dump(mode="json")


def waiting(account, contact: str, name: str, subject: str):
    instant = timezone.now() - dt.timedelta(minutes=5)
    return make_conversation(
        account,
        contact,
        contact_name=name,
        last_message_direction=Message.Direction.INBOUND,
        last_inbound_at=instant,
        last_message_at=instant,
        last_message_subject=subject,
    )


def test_whoever_gets_a_conversation_hears_of_it_and_everyone_of_the_emails_nobody_has(make_user):
    luis, sara = make_user("luis", first_name="Luis"), make_user("sara", first_name="Sara", role="hub_manager")
    citas = make_account("citas@salon.example", people=(luis.person, sara.person))
    ana = waiting(citas, "ana@cliente.example", "Ana", "Cena de empresa")
    bea = waiting(citas, "bea@cliente.example", "Bea", "¿Mesa para 12?")
    manager = as_person(sara, role="hub_manager", language="es")
    run("email_inbox.conversation.assign", {"id": str(ana.id), "assignee_id": str(luis.person.id)}, manager)
    employee = as_person(luis, language="es")

    rows = bell(employee)
    assert (rows["awaiting_reply"]["count"], rows["awaiting_reply"]["title"], rows["awaiting_reply"]["route"]) == (
        2,
        "2 correos de clientes esperando respuesta",
        "/email_inbox/inbox?awaiting_reply=true",
    )
    assert (rows["assigned_to_me"]["count"], rows["assigned_to_me"]["title"], rows["assigned_to_me"]["route"]) == (
        1,
        "1 conversación asignada a ti esperando respuesta",
        "/email_inbox/inbox?assigned=me&awaiting_reply=true",
    )
    told = {(n["key"], n["title"], n["body"], n["route"]) for n in notices(employee)["notices"] if n["app"] == "email_inbox"}
    assert told == {
        ("email_inbox.assigned", "Conversación asignada a ti", "Ana · Cena de empresa", f"/email_inbox/inbox?conversation={ana.id}"),
        ("email_inbox.awaiting_reply", "Correo · Bea", "¿Mesa para 12?", f"/email_inbox/inbox?conversation={bea.id}"),
    }
    # Whoever assigned it counts every email waiting but nothing as theirs, and hears only Bea's: Ana is Luis's.
    assert set(bell(manager)) == {"awaiting_reply"}
    assert [n["body"] for n in notices(manager)["notices"] if n["app"] == "email_inbox"] == ["¿Mesa para 12?"]
    assert {"email_inbox.awaiting_reply", "email_inbox.assigned"} <= set(notices(employee)["sources"])
