"""A new table asked again by the same attempt (TABLE-F02): the answer of the first was lost on its way, and the retry gets
the table the first made instead of the next free number."""

from django.utils.translation import gettext_lazy as _
from live.errors import Conflict

from apps.table.models import Table
from apps.table.schemas.tables import TableIn
from base.attempts import done_before

TABLE_REUSED = _(
    "Table %(number)s was already added, as it was before your latest changes. Find it in Tables: adding again makes "
    "another one."
)


def table_before(data: TableIn) -> Table | None:
    def reused(table: Table) -> Conflict:
        return Conflict(str(TABLE_REUSED) % {"number": table.number}, code="table.attempt_key_reused")

    return done_before(data, lambda key: Table.objects.filter(attempt_key=key).first(), reused)
