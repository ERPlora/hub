"""What the WhatsApp and the email inboxes keep the same way: who gave a conversation to its person and when (a person
is told of a conversation somebody else gave them, never of one they took), and the team's internal notes."""

from django.utils import translation

from apps.email_inbox.models import Conversation as EmailConversation
from apps.email_inbox.models import Note as EmailNote
from apps.whatsapp_inbox.models.conversations import Conversation as WhatsappConversation
from apps.whatsapp_inbox.models.conversations import Note as WhatsappNote
from base.models.inbox import Assignment, InternalNote


def test_both_inboxes_write_down_who_gave_a_conversation_and_when_in_the_same_columns():
    for model in (EmailConversation, WhatsappConversation):
        assert issubclass(model, Assignment)
        by, at = model._meta.get_field("assigned_by"), model._meta.get_field("assigned_at")
        assert (by.column, by.remote_field.model._meta.label, by.remote_field.related_name, by.null) == (
            "assigned_by_hub_user_id",
            "base.HubUser",
            "+",
            True,
        )
        assert (at.column, at.null) == ("assigned_at", True)
        with translation.override("es"):
            assert (str(by.verbose_name), str(at.verbose_name)) == ("asignada por", "asignada el")


def test_both_inboxes_keep_a_note_with_its_author_and_the_name_it_was_written_under():
    for model, conversation in ((EmailNote, EmailConversation), (WhatsappNote, WhatsappConversation)):
        assert issubclass(model, InternalNote)
        assert model._meta.get_field("conversation").remote_field.model is conversation
        assert model._meta.get_field("conversation").remote_field.related_name == "notes"
        author = model._meta.get_field("author")
        assert (author.column, author.remote_field.related_name) == ("author_hub_user_id", "+")
        assert model._meta.ordering == ["-created_at", "-id"]
        assert str(model(text="Llamar mañana a las diez, pide mesa junto a la ventana")) == (
            "Llamar mañana a las diez, pide mesa junto a la ventana"[:60]
        )
        with translation.override("es"):
            assert (str(model._meta.verbose_name), str(model._meta.verbose_name_plural)) == ("nota", "notas")
