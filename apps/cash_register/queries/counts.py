"""The counts of a session: their rows and their read."""

from django.db.models import QuerySet
from live.context import OperationContext
from live.operations import operation

from apps.cash_register.models import Count, Session
from apps.cash_register.queries.sessions import find_session, hides_expected
from apps.cash_register.queries.settings import current_settings
from apps.cash_register.schemas.counts import CountListIn, CountPage
from base.only_theirs import only_theirs
from base.ordering import list_order
from base.queries.ownership import reads_as


def count_row(count: Count) -> dict:
    return {
        "id": count.id,
        "session_id": count.session_id,
        "type": count.type,
        "total": count.total,
        "denominations": count.denominations,
        "notes": count.notes,
        "counted_at": count.counted_at,
        "counted_by": count.counted_by,
    }


def visible_counts(ctx: OperationContext, session: Session) -> QuerySet[Count]:
    """A blind count hides the counts of others from whoever may not see the expected of the open session: what a
    colleague counted, or their notes and coins, is the expected when the drawer adds up. Their own stay."""
    counts = Count.objects.filter(session=session)
    if not hides_expected(ctx, session, current_settings()):
        return counts
    only_theirs()
    whose = reads_as(ctx)
    return counts.filter(counted_by_username=whose) if whose else counts.none()


@operation(
    "cash_register.count.list",
    kind="query",
    permission="cash_register.view_count",
    input=CountListIn,
    output=CountPage,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "show me the counts of session S-261014-0001",
                "list this morning's drawer counts",
            ),
            "es": (
                "enséñame los arqueos de la sesión S-261014-0001",
                "lista los arqueos del cajón de esta mañana",
            ),
        },
        "description": "The counts of a cash session (by its id or number), newest first: opening or closing, the total "
        "counted in cents and its notes and coins. While the session is open, a blind count shows whoever may not see "
        "the expected only their own counts."
    },
)
def list_counts(ctx: OperationContext, params: CountListIn) -> dict:
    """Lists the counts of a cash session (by its id or number), newest first: opening or closing, the total counted
    in cents and its notes and coins.

    While the session is open, a blind count shows whoever may not see the expected cash only their own counts."""
    session = find_session(ctx, params.session_id, params.session)
    counts = visible_counts(ctx, session).order_by(
        *list_order(params.sort, descending=params.dir == "desc")
    )
    page = counts[params.offset : params.offset + params.limit]
    return {
        "rows": [count_row(count) for count in page],
        "total": counts.count(),
        "limit": params.limit,
        "offset": params.offset,
    }
