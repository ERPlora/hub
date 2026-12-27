"""A new section of the open price or a new quick note sent again by the same attempt (SALE-F35, F36): the answer of the
first was lost on its way, and the retry gets the one the first created instead of a second one. One deleted since is
not created a second time."""

from collections.abc import Callable

from django.utils.translation import gettext_lazy as _
from live.errors import Conflict, NotFound

from apps.sale.models.departments import Department, QuickNote
from apps.sale.queries.departments import DEPARTMENT_NOT_FOUND, QUICK_NOTE_NOT_FOUND
from base.attempt_key import AttemptIn
from base.attempts import done_before

DEPARTMENT_REUSED = _(
    "The section %(name)s was already added, as it was before your latest changes: adding it again adds another one."
)
QUICK_NOTE_REUSED = _(
    "The quick note «%(text)s» was already added, as it was before your latest changes: adding it again adds another "
    "one."
)


def _before[Record: Department | QuickNote](
    data: AttemptIn, model: type[Record], reused: Callable[[Record], str], missing: str, code: str
) -> Record | None:
    def refused(record: Record) -> Conflict:
        return Conflict(reused(record), code="sale.attempt_key_reused")

    record = done_before(data, lambda key: model.objects.filter(attempt_key=key).first(), refused)
    if record is not None and record.is_deleted:
        raise NotFound(missing, code=code)
    return record


def department_before(data: AttemptIn) -> Department | None:
    return _before(
        data,
        Department,
        lambda department: str(DEPARTMENT_REUSED) % {"name": department.name},
        str(DEPARTMENT_NOT_FOUND),
        "sale.department_not_found",
    )


def quick_note_before(data: AttemptIn) -> QuickNote | None:
    return _before(
        data,
        QuickNote,
        lambda note: str(QUICK_NOTE_REUSED) % {"text": note.text},
        str(QUICK_NOTE_NOT_FOUND),
        "sale.quick_note_not_found",
    )
