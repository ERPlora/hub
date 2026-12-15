"""The emails of a conversation (EMAIL_INBOX-F09, F10, F12, F14): newest first by pages, each with who sent it, to
whom, its text with what it quotes apart, its files and, for what the Hub sent, its state and who sent it. And the
conversation as the business's chat shows it to its visitor (``conversation.transcript``): oldest first, without
notes nor anything of the mailbox."""

import datetime as dt
import uuid

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live.context import system_context
from live.errors import NotFound, PermissionDenied

from base.tenancy.context import current_alias

from .conftest import A, HUB_DB, NOW, as_person, make_account, make_conversation, make_message, run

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


def answers(thread) -> dict:
    rows = run("email_inbox.message.list", {"id": str(thread["ana"].id)}, as_person(thread["luis"])).rows
    return {row.id: row.answers_id for row in rows}


def answering(message, earlier) -> None:
    message.in_reply_to = earlier.message_id
    message.save(update_fields=["in_reply_to"])


def test_each_email_says_which_email_of_its_conversation_it_answers(thread):
    """The line «In reply to…» of a thread that forks: Ana writes back to her first email, not to the last one."""
    answering(thread["answered"], thread["asked"])
    answering(thread["elsewhere"], thread["answered"])
    answering(thread["again"], thread["asked"])
    assert answers(thread) == {
        thread["asked"].id: None,
        thread["answered"].id: thread["asked"].id,
        thread["elsewhere"].id: thread["answered"].id,
        thread["again"].id: thread["asked"].id,
    }


def test_an_email_answering_one_the_conversation_does_not_have_answers_none(thread, make_user):
    thread["again"].in_reply_to = "lost@cliente.example"
    thread["again"].save(update_fields=["in_reply_to"])
    other = make_conversation(thread["ana"].account, "otro@cliente.example")
    elsewhere = make_message(other, "x1@cliente.example", sent_at=NOW - 40 * MINUTE)
    answering(thread["elsewhere"], elsewhere)
    found = answers(thread)
    assert (found[thread["again"].id], found[thread["elsewhere"].id]) == (None, None)


def test_what_each_email_answers_is_read_at_once_for_the_whole_page(thread):
    luis = as_person(thread["luis"])
    answering(thread["again"], thread["asked"])

    def reads() -> int:
        with CaptureQueriesContext(connections[current_alias()]) as queries:
            run("email_inbox.message.list", {"id": str(thread["ana"].id)}, luis)
        return len(queries)

    reads()
    one = reads()
    for index in range(3):
        later = make_message(thread["ana"], f"a{index + 3}@cliente.example", sent_at=NOW + (index + 1) * MINUTE)
        answering(later, thread["answered"])
    assert reads() == one


def test_one_email_read_by_its_id_says_what_it_answers(thread):
    answering(thread["answered"], thread["asked"])
    email = run("email_inbox.message.get", {"id": str(thread["answered"].id)}, as_person(thread["luis"]))
    assert email.answers_id == thread["asked"].id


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


# ── The chat's transcript ─────────────────────────────────────────────────────────────────────────────────────────────


def transcript(conversation, **params):
    return run("email_inbox.conversation.transcript", {"conversation_id": str(conversation.id), **params}, system_context(A))


def test_the_chat_reads_the_conversation_oldest_first_without_the_mailbox_s_data(thread):
    out = transcript(thread["ana"])
    assert out.has_more is False
    assert [(row.direction, row.author_name, row.text) for row in out.messages] == [
        ("inbound", "Ana", "¿Tenéis hueco el jueves?"),
        ("outbound", "Luis", "Sí, a las 10."),
        ("outbound", "Recepción Salón", "Te esperamos."),
        ("inbound", "Ana", "¡Gracias! Os mando el plano."),
    ]
    last = out.messages[-1]
    assert (last.id, last.created_at) == (thread["again"].id, NOW)
    assert [file.model_dump() for file in last.attachments] == [
        {"id": "f1", "name": "plano.pdf", "content_type": "application/pdf", "size": 2048}
    ]
    assert set(type(last).model_fields) == {"id", "direction", "author_name", "text", "created_at", "attachments"}


def test_what_the_hub_sends_is_there_from_when_it_is_saved(thread):
    thread["answered"].status = "queued"
    thread["answered"].save(update_fields=["status"])
    assert "Sí, a las 10." in [row.text for row in transcript(thread["ana"]).messages]


def test_the_chat_reads_back_from_the_oldest_it_has(thread):
    newest = transcript(thread["ana"], limit=2)
    assert ([row.id for row in newest.messages], newest.has_more) == ([thread["elsewhere"].id, thread["again"].id], True)
    older = transcript(thread["ana"], before=str(thread["elsewhere"].id), limit=2)
    assert ([row.id for row in older.messages], older.has_more) == ([thread["asked"].id, thread["answered"].id], False)


def test_two_emails_of_the_same_instant_keep_their_order_by_id(thread):
    thread["elsewhere"].sent_at = thread["again"].sent_at
    thread["elsewhere"].save(update_fields=["sent_at"])
    ordered = sorted([thread["elsewhere"].id, thread["again"].id])
    assert [row.id for row in transcript(thread["ana"], limit=2).messages] == ordered
    assert [row.id for row in transcript(thread["ana"], before=str(ordered[1]), limit=1).messages] == ordered[:1]


def test_an_email_of_another_conversation_is_not_where_one_reads_back_from(thread):
    with pytest.raises(NotFound):
        transcript(thread["ana"], before=str(uuid.uuid4()))


def test_nobody_but_the_system_reads_the_transcript(thread):
    with pytest.raises(PermissionDenied):
        run(
            "email_inbox.conversation.transcript",
            {"conversation_id": str(thread["ana"].id)},
            as_person(thread["luis"], role="hub_owner"),
        )
