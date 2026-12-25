"""A task or a comment sent again by the same attempt (TASK-F01, F09, F10, F13): the answer of the first was lost on its
way, and the retry gets what the first made instead of making another."""

from django.utils.translation import gettext_lazy as _
from live.errors import Conflict

from apps.task.models import Comment, Task
from base.attempt_key import AttemptIn
from base.attempts import done_before

REUSED = "task.attempt_key_reused"
TASK_REUSED = _(
    "The task %(number)s was already created, as it was before your latest changes. Find it in Tasks: creating it again "
    "makes another one."
)
COMMENT_REUSED = _(
    "Your comment was already added, as it was before your latest changes: it is in the task. Commenting again adds "
    "another one."
)


def task_before(data: AttemptIn) -> Task | None:
    def reused(task: Task) -> Conflict:
        return Conflict(str(TASK_REUSED) % {"number": task.number}, code=REUSED)

    return done_before(data, lambda key: Task.objects.filter(attempt_key=key).first(), reused)


def comment_before(data: AttemptIn) -> Comment | None:
    """Asked with the task locked, so that the same attempt sent at the same time has finished."""

    def reused(_comment: Comment) -> Conflict:
        return Conflict(str(COMMENT_REUSED), code=REUSED)

    return done_before(data, lambda key: Comment.objects.filter(attempt_key=key).first(), reused)
