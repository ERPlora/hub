"""Writes of a task's comments (TASK-F10): a comment is added to the thread, signed by whoever writes it."""

from live.confirm import Confirm
from live.context import OperationContext
from live.operations import operation
from live.outbox import record_event

from apps.task import events
from apps.task.models import Comment
from apps.task.queries.comments import comment_row
from apps.task.queries.reads import CHANGE_ALL, Caller
from apps.task.schemas import CommentIn, CommentOut
from apps.task.services.attempts import comment_before
from apps.task.services.writes import _changeable
from base.attempts import attempt_of
from base.services.sessions import acting_hub_user

@operation(
    "task.comment.add",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="task.change",
    input=CommentIn,
    output=CommentOut,
    expose_api=True,
    confirm=Confirm(check="task.comment.task", yes_permission=CHANGE_ALL),
)
def add_comment(ctx: OperationContext, data: CommentIn) -> dict:
    """Adds a comment to the thread of a task the caller may change, signed by the caller; a comment cannot be edited and
    goes only with its task.

    The task is named by its id, number or title; a retry with the same ``attempt_key`` answers the comment it made."""
    author = acting_hub_user(ctx)
    caller = Caller(ctx)
    task = _changeable(caller, data.task_id, data.task)
    comment = comment_before(data)
    if comment is None:
        comment = Comment.objects.create(task=task, author=author, text=data.text, **attempt_of(data))
        record_event(ctx, events.COMMENT_ADDED, {"id": str(comment.pk), "task_id": str(task.pk)})
    return comment_row(comment)
