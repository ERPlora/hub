"""A note added to a conversation of either inbox (EMAIL_INBOX-F17, WHATSAPP_INBOX-F36) by other attempts, or by the same
one with another text. Added again just as it was, each app's own test sends it twice."""

from types import SimpleNamespace

import pytest
from django.utils import timezone, translation
from live.errors import Conflict

from apps.email_inbox.models import Note as EmailNote
from apps.email_inbox.tests.conftest import make_account, make_conversation
from apps.whatsapp_inbox.models.conversations import Conversation as WhatsappConversation
from apps.whatsapp_inbox.models.conversations import Note as WhatsappNote
from base.attempt_key import AttemptIn
from base.services.inbox_notes import add_internal_note
from base.tenancy.tests.business import HUB_DB, in_business_a

__all__ = ["in_business_a"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("in_business_a")]
KEY = "note-0190c5a0-0001"


class NoteIn(AttemptIn):
    text: str


@pytest.fixture(params=["email_inbox", "whatsapp_inbox"])
def inbox(request):
    if request.param == "email_inbox":
        notes, conversation = EmailNote, make_conversation(make_account("citas@salon.example"))
    else:
        notes, conversation = WhatsappNote, WhatsappConversation.objects.create(phone="+34600111222")

    def add(text="Call her after five", key: str | None = None):
        return add_internal_note(notes, conversation, NoteIn(text=text, attempt_key=key), None, timezone.now())

    return SimpleNamespace(app=request.param, notes=notes, add=add)


def test_two_attempts_with_the_same_note_are_two_notes(inbox):
    added = [inbox.add(key=KEY), inbox.add(key=f"{KEY}-other"), inbox.add(), inbox.add()]
    assert [new for _, new in added] == [True] * 4
    assert inbox.notes.objects.count() == 4


@pytest.mark.parametrize(
    ("language", "said"),
    [
        (
            "en",
            "Your note was already added, as it was before your latest changes: it is in the conversation. Adding a note "
            "again adds another one.",
        ),
        (
            "es",
            "Tu nota ya está puesta, tal como estaba antes de tus últimos cambios: está en la conversación. Si vuelves a "
            "añadir una nota, saldrá otra.",
        ),
    ],
)
def test_its_key_with_another_note_is_refused_saying_that_the_note_is_already_there(inbox, language, said):
    inbox.add(key=KEY)
    with translation.override(language), pytest.raises(Conflict) as refused:
        inbox.add("Call her before noon", key=KEY)
    assert (refused.value.code, refused.value.message) == (f"{inbox.app}.attempt_key_reused", said)
    assert inbox.notes.objects.count() == 1
