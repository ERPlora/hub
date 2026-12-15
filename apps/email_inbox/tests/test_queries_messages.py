"""The emails of a conversation (EMAIL_INBOX-F09, F10, F12, F14): newest first by pages, each with who sent it, to
whom, its text with what it quotes apart, its files and, for what the Hub sent, its state and who sent it."""

import datetime as dt
import uuid

import pytest
from live.errors import NotFound

from .conftest import HUB_DB, NOW, as_person, make_account, make_conversation, make_message, run

pytestmark = HUB_DB

MINUTE = dt.timedelta(minutes=1)
FILE = {"id": "f1", "name": "plano.pdf", "content_type": "application/pdf", "size": 2048, "content_id": "", "part": "2"}


@pytest.fixture
def thread(make_user):
    """Ana asks, Luis answers from the Hub, somebody answers from another program, Ana writes back with a file."""
    luis = make_user("luis", first_name="Luis")
    citas = make_account("citas@salon.example", people=(luis.person,))
    ana = make_conversation(citas, "ana@cliente.example", contact_name="Ana", last_message_at=NOW)
    asked = make_message(
        ana,
        "a1@cliente.example",
        from_address="ana@cliente.example",
        from_name="Ana",
        to=[{"address": "citas@salon.example", "name": ""}],
        subject="Cita",
        text="¿Tenéis hueco el jueves?",
        sent_at=NOW - 30 * MINUTE,
        folder="INBOX",
        uid=7,
    )
    answered = make_message(
        ana,
        "h1@salon.example",
        direction="outbound",
        origin="hub",
        status="sent",
        from_address="citas@salon.example",
        from_name="Luis",
        to=[{"address": "ana@cliente.example", "name": "Ana"}],
        subject="Re: Cita",
        text="Sí, a las 10.",
        quoted="> ¿Tenéis hueco el jueves?",
        sent_at=NOW - 20 * MINUTE,
        sent_by=luis.person,
        sent_by_name="Luis",
    )
    elsewhere = make_message(
        ana,
        "o1@salon.example",
        direction="outbound",
        origin="mailbox",
        from_address="citas@salon.example",
        from_name="Recepción Salón",
        subject="Re: Cita",
        text="Te esperamos.",
        sent_at=NOW - 10 * MINUTE,
    )
    again = make_message(
        ana,
        "a2@cliente.example",
        from_address="ana@cliente.example",
        from_name="",
        subject="Re: Cita",
        text="¡Gracias! Os mando el plano.",
        attachments=[FILE],
        sent_at=NOW,
    )
    return {"luis": luis, "ana": ana, "asked": asked, "answered": answered, "elsewhere": elsewhere, "again": again}


# ── The thread of the inbox ───────────────────────────────────────────────────────────────────────────────────────────


def test_the_emails_of_a_conversation_newest_first_by_pages(thread):
    luis = as_person(thread["luis"])
    page = run("email_inbox.message.list", {"id": str(thread["ana"].id), "limit": 3}, luis)
    assert [row.text for row in page.rows] == ["¡Gracias! Os mando el plano.", "Te esperamos.", "Sí, a las 10."]
    assert page.total == 4
    rest = run("email_inbox.message.list", {"conversation": "Ana", "offset": 3}, luis).rows
    assert [row.id for row in rest] == [thread["asked"].id]


def test_each_email_says_who_sent_it_to_whom_its_state_and_its_files(thread):
    rows = {row.id: row for row in run("email_inbox.message.list", {"id": str(thread["ana"].id)}, as_person(thread["luis"], role="hub_owner")).rows}
    answered = rows[thread["answered"].id]
    assert (answered.direction, answered.origin, answered.status, answered.sent_by_name, answered.quoted) == (
        "outbound",
        "hub",
        "sent",
        "Luis",
        "> ¿Tenéis hueco el jueves?",
    )
    assert [(to.address, to.name) for to in answered.to] == [("ana@cliente.example", "Ana")]
    elsewhere = rows[thread["elsewhere"].id]
    assert (elsewhere.origin, elsewhere.from_name, elsewhere.sent_by_name) == ("mailbox", "Recepción Salón", "")
    again = rows[thread["again"].id]
    assert (again.from_name, again.from_address) == ("ana@cliente.example", "ana@cliente.example")
    assert [(file.id, file.name, file.content_type, file.size) for file in again.attachments] == [
        ("f1", "plano.pdf", "application/pdf", 2048)
    ]


def test_a_failed_send_says_the_server_s_answer(thread):
    thread["answered"].status = "failed"
    thread["answered"].error_code = "554"
    thread["answered"].error_message = "Message too large"
    thread["answered"].save(update_fields=["status", "error_code", "error_message"])
    rows = run("email_inbox.message.list", {"id": str(thread["ana"].id)}, as_person(thread["luis"])).rows
    failed = next(row for row in rows if row.id == thread["answered"].id)
    assert (failed.status, failed.error_code, failed.error_message) == ("failed", "554", "Message too large")


def test_the_emails_of_an_account_out_of_reach_are_as_if_they_did_not_exist(thread, make_user):
    diego = make_user("diego")
    make_account("info@salon.example", people=(diego.person,))
    with pytest.raises(NotFound) as excinfo:
        run("email_inbox.message.list", {"id": str(thread["ana"].id)}, as_person(diego, role="hub_owner"))
    assert excinfo.value.code == "email_inbox.no_access"


def test_one_email_is_read_by_its_id_as_the_thread_shows_it(thread):
    """What names an email on the card of sending it again: the email as its thread lists it."""
    email = run("email_inbox.message.get", {"id": str(thread["answered"].id)}, as_person(thread["luis"]))
    listed = run("email_inbox.message.list", {"id": str(thread["ana"].id)}, as_person(thread["luis"])).rows
    assert email == next(row for row in listed if row.id == thread["answered"].id)
    assert email.subject == "Re: Cita"


def test_an_email_of_an_account_out_of_reach_or_gone_is_not_found(thread, make_user):
    diego = make_user("diego")
    make_account("info@salon.example", people=(diego.person,))
    for wanted in (thread["answered"].id, uuid.uuid4()):
        with pytest.raises(NotFound) as excinfo:
            run("email_inbox.message.get", {"id": str(wanted)}, as_person(diego, role="hub_owner"))
        assert excinfo.value.code == "email_inbox.no_access"
