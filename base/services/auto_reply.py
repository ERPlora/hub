"""When the automatic reply of a shared inbox keeps quiet in a conversation (``base.models.inbox.AutoReplyPause``): a
person of the team who writes in it or assigns it pauses it for ``PAUSE``, counted again from each thing they do;
closing the conversation or resuming it by hand ends the pause. Each function answers the fields to save."""

import datetime as dt

from live.context import OperationContext

from base.assistant import on_behalf
from base.models.inbox import AutoReplyPause
from base.permissions import is_a_person

PAUSE = dt.timedelta(hours=4)
_FIELDS = ("auto_reply_paused_until",)


def pause(row: AutoReplyPause, *, at: dt.datetime) -> tuple[str, ...]:
    """The team had ``row`` at ``at``. A message of the phone that arrives late never shortens the pause."""
    until = at + PAUSE
    if row.auto_reply_paused_until is None or row.auto_reply_paused_until < until:
        row.auto_reply_paused_until = until
    return _FIELDS


def pause_for_person(ctx: OperationContext, row: AutoReplyPause, *, at: dt.datetime) -> tuple[str, ...]:
    """``pause`` when a signed-in person does it; an automation, an API key or the platform leaves the reply on."""
    return pause(row, at=at) if is_a_person(ctx.actor) else ()


def pause_for_writer(ctx: OperationContext, row: AutoReplyPause, *, at: dt.datetime) -> tuple[str, ...]:
    """``pause_for_person`` for a message: what the assistant sends for somebody is not a person answering."""
    return () if on_behalf.of_a_person() else pause_for_person(ctx, row, at=at)


def resume(row: AutoReplyPause) -> tuple[str, ...]:
    row.auto_reply_paused_until = None
    return _FIELDS
