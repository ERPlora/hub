"""A copy of a report (REPORTS-F07) or of a block (REPORTS-F05) asked again by the same attempt: the answer of the first
was lost on its way, and the retry gets the copy the first made."""

from django.utils.translation import gettext_lazy as _
from live.errors import Conflict

from apps.reports.models import Block, Report
from apps.reports.schemas import BlockDuplicateIn, ReportDuplicateIn
from base.attempts import done_before

REPORT_REUSED = _("%(title)s was already made: duplicating again makes another copy.")
BLOCK_REUSED = _("The copy of the block was already made: duplicating again makes another copy.")
REUSED = "reports.attempt_key_reused"


def report_before(data: ReportDuplicateIn) -> Report | None:
    def reused(copy: Report) -> Conflict:
        return Conflict(str(REPORT_REUSED) % {"title": copy.title}, code=REUSED)

    return done_before(data, lambda key: Report.objects.filter(attempt_key=key).first(), reused)


def block_before(data: BlockDuplicateIn) -> Block | None:
    """Asked with the report locked, so that the same attempt sent at the same time has finished."""

    def reused(_copy: Block) -> Conflict:
        return Conflict(str(BLOCK_REUSED), code=REUSED)

    return done_before(data, lambda key: Block.objects.filter(attempt_key=key).first(), reused)
