"""The team's notes on a conversation (WHATSAPP_INBOX-F36)."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import operation
from live.outbox import record_event

from apps.whatsapp_inbox import clock, events
from apps.whatsapp_inbox.models.conversations import Note
from apps.whatsapp_inbox.queries.conversations import find_conversation
from apps.whatsapp_inbox.queries.notes import NOTE_NOT_FOUND, may_delete_note, note_out
from apps.whatsapp_inbox.queries.reads import actor_id
from apps.whatsapp_inbox.schemas.notes import NoteAddIn, NoteDeletedOut, NoteOut, NoteRefIn
from base.attempts import attempt_of, done_before, saved_once
from base.queries.people import team_name
from base.services.sessions import acting_hub_user

NOTE_NOT_YOURS = _("You may only delete your own notes.")
NOTE_REUSED = _(
    "Your note was already added, as it was before your latest changes: it is in the conversation. Adding a note again "
    "adds another one."
)


def _note_before(data: NoteAddIn) -> Note | None:
    """The note this very attempt added: the answer of the first was lost on its way."""

    def reused(_note: Note) -> Conflict:
        return Conflict(str(NOTE_REUSED), code="whatsapp_inbox.attempt_key_reused")

    return done_before(data, lambda key: Note.objects.filter(attempt_key=key).first(), reused)


@operation(
    "whatsapp_inbox.note.add",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="whatsapp_inbox.reply",
    input=NoteAddIn,
    output=NoteOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "add a note to Nuria's chat: call her back after five",
                "leave an internal note on Jorge's conversation",
                "write down on Elena's WhatsApp that she prefers Tuesdays",
            ),
            "es": (
                "añade una nota al chat de Nuria: llamarla después de las cinco",
                "apunta en el WhatsApp de Elena que prefiere los martes",
                "escribe una nota interna en la conversación de Jorge",
            ),
        },
        "description": "Leaves an internal note on a WhatsApp conversation for the team; the customer never sees it.",
        "risk": "normal",
        "check": "whatsapp_inbox.conversation.find",
    },
)
def add_note(ctx: OperationContext, data: NoteAddIn) -> dict:
    conversation = find_conversation(ctx, data.id, data.conversation)
    author = acting_hub_user(ctx)
    me = None if author is None else author.pk
    if (already := _note_before(data)) is not None:
        return note_out(ctx, already, me)
    note = Note(
        conversation=conversation,
        text=data.text,
        author=author,
        author_name=team_name(author),
        created_at=clock.now(),
        **attempt_of(data),
    )
    note, made = saved_once(note, lambda: _note_before(data), lambda new: new.save())
    if not made:
        return note_out(ctx, note, me)
    record_event(
        ctx,
        events.NOTE_ADDED,
        {"id": str(note.id), "conversation_id": str(conversation.id)},
    )
    return note_out(ctx, note, me)


@operation(
    "whatsapp_inbox.note.delete",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="whatsapp_inbox.reply",
    input=NoteRefIn,
    output=NoteDeletedOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "delete my note on Nuria's chat",
                "remove the internal note about the deposit",
                "take off the note I left on Jorge's conversation",
            ),
            "es": (
                "borra la nota del chat de Nuria",
                "elimina la nota interna sobre la señal",
                "quita la nota que dejé en la conversación de Jorge",
            ),
        },
        "description": "Deletes an internal note of a WhatsApp conversation: one's own, or anybody's for a manager.",
        "risk": "high",
    },
)
def delete_note(ctx: OperationContext, data: NoteRefIn) -> dict:
    note = (
        Note.objects.select_for_update()
        .filter(pk=data.id, conversation__erased_at__isnull=True)
        .first()
    )
    if note is None:
        raise NotFound(str(NOTE_NOT_FOUND), code="whatsapp_inbox.note_not_found")
    if not may_delete_note(ctx, note, actor_id(ctx)):
        raise PermissionDenied(str(NOTE_NOT_YOURS))
    conversation_id = note.conversation_id
    note.delete()
    record_event(
        ctx,
        events.NOTE_DELETED,
        {"id": str(data.id), "conversation_id": str(conversation_id)},
    )
    return {"id": data.id}
