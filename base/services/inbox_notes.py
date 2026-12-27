"""The team's internal note on a conversation, as the WhatsApp and the email inboxes both add it. A note added again by
the same attempt, whose first answer was lost on its way, is the note the first one added."""

import datetime as dt

from django.db.models import Model
from django.utils.translation import gettext_lazy as _
from live.errors import Conflict

from base.attempt_key import AttemptIn
from base.attempts import attempt_of, done_before, saved_once
from base.models import HubUser
from base.models.inbox import InternalNote
from base.queries.people import team_name

NOTE_REUSED = _(
    "Your note was already added, as it was before your latest changes: it is in the conversation. Adding a note again "
    "adds another one."
)


def add_internal_note[Note: InternalNote](
    notes: type[Note], conversation: Model, data: AttemptIn, author: HubUser | None, at: dt.datetime
) -> tuple[Note, bool]:
    """The note whose ``text`` is that of ``data`` in ``conversation``, and whether it was added now: only then is it told."""

    def reused(_note: Note) -> Conflict:
        return Conflict(str(NOTE_REUSED), code=f"{notes._meta.app_label}.attempt_key_reused")

    def before() -> Note | None:
        return done_before(data, lambda key: notes.objects.filter(attempt_key=key).first(), reused)

    if (already := before()) is not None:
        return already, False
    note = notes(
        conversation=conversation,
        text=data.text,
        author=author,
        author_name=team_name(author),
        created_at=at,
        **attempt_of(data),
    )
    return saved_once(note, before, lambda new: new.save())
