"""The team's notes on a conversation: who may delete one, their list and one note."""

from uuid import UUID

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation

from apps.email_inbox.models import Note
from apps.email_inbox.queries import access
from apps.email_inbox.queries.conversations import actor_id, find_conversation, page
from apps.email_inbox.schemas.notes import NoteListIn, NoteOut, NotePage, NoteRefIn

NOTE_NOT_FOUND = _("That note no longer exists.")
NOTE_NOT_FOUND_CODE = "email_inbox.note_not_found"


def may_delete_note(ctx: OperationContext, note: Note, me: UUID | None) -> bool:
    """The author deletes their own note; whoever may assign deletes anybody's. ``me`` is the caller's person, read
    once by whoever asks about several notes."""
    return (note.author_id is not None and note.author_id == me) or ctx.has("email_inbox.assign")


def note_out(ctx: OperationContext, row: Note, me: UUID | None) -> dict:
    return {
        "id": row.id,
        "conversation_id": row.conversation_id,
        "text": row.text,
        "author_id": row.author_id,
        "author_name": row.author_name,
        "created_at": row.created_at,
        "can_delete": may_delete_note(ctx, row, me),
    }


def reachable_note(ctx: OperationContext, note_id: UUID, *, lock: bool = False) -> Note:
    """The note ``note_id`` of a conversation ``ctx`` reaches (``lock`` locks it); out of reach or gone, the same
    ``NotFound``."""
    rows = Note.objects.filter(conversation__in=access.conversations_of(ctx)).select_related("conversation")
    if lock:
        rows = rows.select_for_update(of=("self",))
    note = rows.filter(pk=note_id).first()
    if note is None:
        raise NotFound(str(NOTE_NOT_FOUND), code=NOTE_NOT_FOUND_CODE)
    return note


@operation(
    "email_inbox.note.list",
    kind="query",
    permission="email_inbox.view",
    input=NoteListIn,
    output=NotePage,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "what notes does the email with Ana have?",
                "show me the internal notes of the Reformas Lema email",
                "did anyone leave a note on the kitchen quote email?",
            ),
            "es": (
                "¿qué notas tiene el correo de Ana?",
                "enséñame las notas internas del correo de Reformas Lema",
                "¿alguien dejó una nota en el correo del presupuesto?",
            ),
        },
        "description": "The internal notes of an email conversation, newest first: what the team wrote about it.",
    },
)
def list_notes(ctx: OperationContext, params: NoteListIn) -> dict:
    """Lists the internal notes of an email conversation, newest first: what the team wrote about it."""
    conversation = find_conversation(ctx, params.id, params.conversation)
    rows = Note.objects.filter(conversation=conversation).order_by("-created_at", "-id")
    me = actor_id(ctx)
    return page(rows, params, lambda note: note_out(ctx, note, me))


# Not an assistant tool: what names a note on the card of ``email_inbox.note.delete``, by its text; the model finds the
# notes of a conversation in their list.
@operation(
    "email_inbox.note.get",
    kind="query",
    permission="email_inbox.view",
    input=NoteRefIn,
    output=NoteOut,
    ai=INTERNAL,
)
def get_note(ctx: OperationContext, data: NoteRefIn) -> dict:
    return note_out(ctx, reachable_note(ctx, data.id), actor_id(ctx))
