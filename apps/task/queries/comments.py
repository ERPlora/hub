"""Reads of a task's comments (TASK-F10): its thread, the newest first, with the author of each comment."""

from live.context import OperationContext
from live.operations import operation

from apps.task.models import Comment
from apps.task.queries.reads import Caller, _page, resolve_task, user_name
from apps.task.schemas import CommentListIn, CommentPage
from base.queries.people import with_shown_names


def comment_row(comment: Comment) -> dict:
    return {
        "id": comment.pk,
        "task_id": comment.task_id,
        "text": comment.text,
        "author_id": comment.author_id,
        "author_name": user_name(comment, "author"),
        "created_at": comment.created_at,
    }


@operation(
    "task.comment.list",
    kind="query",
    permission="task.view",
    input=CommentListIn,
    output=CommentPage,
    expose_api=True,
)
def list_comments(ctx: OperationContext, params: CommentListIn) -> dict:
    """Lists the comments of one task (named by its id, number or title), the newest first, with who wrote each one."""
    task = resolve_task(Caller(ctx), params.task_id, params.task)
    comments = with_shown_names(Comment.objects.filter(task=task).select_related("author"), "author")
    return _page(comments.order_by("-created_at", "-id"), params, comment_row)
