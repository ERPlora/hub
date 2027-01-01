"""The team's notes on a conversation (EMAIL_INBOX-F17): never seen by the other side nor sent to the mailbox."""

from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import PermissionDenied
from live.operations import operation
from live.outbox import record_event

from apps.email_inbox import events
from apps.email_inbox.models import Conversation, Note
from apps.email_inbox.queries.conversations import actor_id, find_conversation
from apps.email_inbox.queries.notes import may_delete_note, note_out, reachable_note
from apps.email_inbox.schemas.notes import NoteAddIn, NoteDeletedOut, NoteOut, NoteRefIn
from base.services.inbox_notes import add_internal_note
from base.services.sessions import acting_hub_user

NOTE_NOT_YOURS = _("You may only delete your own notes.")


def _told(ctx: OperationContext, name: str, note_id, conversation: Conversation) -> None:
    record_event(
        ctx,
        name,
        {"id": str(note_id), "conversation_id": str(conversation.id), "account_id": str(conversation.account_id)},
    )


@operation(
    "email_inbox.note.add",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="email_inbox.reply",
    input=NoteAddIn,
    output=NoteOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "add a note to Ana's email: call her after five",
                "leave an internal note on the Reformas Lema email",
                "note on the quote email that they want it by Friday",
            ),
            "es": (
                "añade una nota al correo de Ana: llamarla después de las cinco",
                "deja una nota interna en el correo de Reformas Lema",
                "apunta en el correo del presupuesto que lo quieren para el viernes",
            ),
        },
        "description": "Leaves an internal note on an email conversation for the team; the other side never sees it.",
        "risk": "normal",
        "check": "email_inbox.conversation.find",
    },
)
def add_note(ctx: OperationContext, data: NoteAddIn) -> dict:
    """Leaves an internal note on an email conversation for the team; the other side never sees it."""
    conversation = find_conversation(ctx, data.id, data.conversation)
    author = acting_hub_user(ctx)
    note, added = add_internal_note(Note, conversation, data, author, timezone.now())
    if added:
        _told(ctx, events.NOTE_ADDED, note.id, conversation)
    return note_out(ctx, note, None if author is None else author.pk)


@operation(
    "email_inbox.note.delete",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="email_inbox.reply",
    input=NoteRefIn,
    output=NoteDeletedOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "delete my note on Ana's email",
                "remove the internal note about the deposit from the email",
                "take off the note I left on the Reformas Lema email",
            ),
            "es": (
                "borra mi nota del correo de Ana",
                "elimina la nota interna sobre la señal del correo",
                "quita la nota que dejé en el correo de Reformas Lema",
            ),
        },
        "description": "Deletes an internal note of an email conversation: one's own, or anybody's for a manager.",
        "risk": "high",
    },
)
def delete_note(ctx: OperationContext, data: NoteRefIn) -> dict:
    """Deletes an internal note of an email conversation: the caller's own, or anybody's for whoever may assign."""
    note = reachable_note(ctx, data.id, lock=True)
    if not may_delete_note(ctx, note, actor_id(ctx)):
        raise PermissionDenied(str(NOTE_NOT_YOURS))
    conversation = note.conversation
    note.delete()
    _told(ctx, events.NOTE_DELETED, data.id, conversation)
    return {"id": data.id}
