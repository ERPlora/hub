"""What somebody wrote outlives its conversation (EMAIL_INBOX-F05, F24, F28): a conversation leaves the inbox when the
mailbox no longer has any of its emails (one archived in Gmail, deleted elsewhere), and a reply being written, on its
way or scheduled in it stays as a new email of its account, with its recipients, «Re:» of the conversation's subject,
its text, its files, its state and its time; a scheduled one still leaves at its time. Disconnecting the account takes
everything, as its question says."""

import datetime as dt
import uuid

from apps.email_inbox.models import Account, Conversation, Draft, Message, OutgoingFile

from .conftest import HUB_DB, NOW, as_person, events, run, system
from .drafting import save, schedule, send, written

pytestmark = HUB_DB

AT = NOW + dt.timedelta(hours=20)


def archived_in_the_mailbox(conversation) -> None:
    """Its only email is no longer in the mailbox's inbox: the next reading takes it out."""
    conversation.messages.update(folder="inbox", uidvalidity=7, uid=1)
    system(
        "email_inbox.message.remove_gone",
        {"account_id": str(conversation.account_id), "folder": "inbox", "uidvalidity": 7, "uids": [1]},
    )


def test_a_scheduled_reply_stays_as_a_new_email_and_leaves_at_its_time(clock, citas, lucia, luis):
    later = schedule(luis, written(luis, lucia), AT)
    OutgoingFile.objects.create(
        account=citas, draft_id=later.id, name="carta.pdf", content_type="application/pdf", size=3, content=b"pdf"
    )

    archived_in_the_mailbox(lucia)

    assert not Conversation.objects.filter(pk=lucia.pk).exists()
    kept = Draft.objects.get(pk=later.id)
    assert (kept.conversation_id, kept.answers_id, kept.account_id) == (None, None, citas.pk)
    assert (kept.subject, kept.text) == ("Re: Cena", "El viernes tenemos sitio.")
    assert kept.to == [{"address": "lucia@cliente.example", "name": "Lucía Ferrer"}]
    assert (kept.status, kept.send_at, kept.version) == ("scheduled", AT, later.version + 1)
    assert list(kept.files.values_list("name", flat=True)) == ["carta.pdf"]
    listed = run("email_inbox.draft.list", {"scheduled": True}, as_person(luis)).rows
    assert [(row.id, row.conversation_id, row.subject) for row in listed] == [(later.id, None, "Re: Cena")]

    clock(20 * 3600)
    assert system("email_inbox.draft.send_due", {}).emails == 1
    sent = Message.objects.get(pk=later.id)
    assert (sent.subject, sent.conversation.contact_address) == ("Re: Cena", "lucia@cliente.example")


def test_a_reply_being_written_stays_in_drafts_and_one_on_its_way_still_leaves(clock, citas, lucia, luis):
    being_written = written(luis, lucia, text="A medias")

    archived_in_the_mailbox(lucia)

    drafts = run("email_inbox.draft.list", {}, as_person(luis)).rows
    assert [(row.id, row.subject, row.preview) for row in drafts] == [(being_written.id, "Re: Cena", "A medias")]
    assert [event["id"] for event in events("email_inbox.draft.saved")] == [str(being_written.id)]

    other = Conversation.objects.create(account=citas, contact_address="eva@cliente.example", subject="Mesa")
    Message.objects.create(account=citas, conversation=other, message_id="m2@cliente.example", sent_at=NOW)
    going = send(luis, written(luis, other))
    archived_in_the_mailbox(other)
    clock(10)
    assert system("email_inbox.draft.send_due", {}).emails == 1
    assert Message.objects.get(pk=going.id).subject == "Re: Mesa"


def test_a_new_email_keeps_its_own_subject(clock, citas, luis):
    new = save(luis, account_id=str(citas.id), to=[{"address": "a@b.example"}], subject="Pedido")
    conversation = Conversation.objects.create(account=citas, contact_address="a@b.example", subject="Otra")
    Message.objects.create(account=citas, conversation=conversation, message_id="m3@cliente.example", sent_at=NOW)

    archived_in_the_mailbox(conversation)

    assert Draft.objects.get(pk=new.id).subject == "Pedido"


def test_disconnecting_the_account_still_takes_everything(clock, citas, lucia, luis):
    schedule(luis, written(luis, lucia), AT)
    save(luis, account_id=str(citas.id), subject="Pedido", send_key=str(uuid.uuid4()))

    run("email_inbox.account.disconnect", {"account_id": str(citas.id)})

    assert not Account.objects.exists()
    assert not Draft.objects.exists()
