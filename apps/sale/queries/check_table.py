"""The table a check that has just ended was at, and how that table is now, as Tables says it (Sales does not require
Tables). Tables reads its floor from Sales's checks, so the answer already counts this check as ended, before Tables
closes its own record of it."""

import logging
from uuid import UUID

from live.context import OperationContext
from live.errors import NotFound

from apps.sale.queries.other_apps import answer_if_on

TABLE_OF_CHECK = "table.session.by_order"
TABLE_NOW = "table.table.get"

logger = logging.getLogger(__name__)


def table_left(ctx: OperationContext, order_id: UUID) -> dict | None:
    """The table the ended check ``order_id`` was at last and its status now, as ``CheckTableOut``; ``None`` when it was
    at none, the table is deleted, or Tables is off or not the caller's to read. The check ended in Sales whatever Tables
    answers: a read of Tables that fails names no table, logged, and never undoes the void."""
    try:
        return _table_left(ctx, order_id)
    except Exception:
        logger.warning("Sales: the voided check %s names no table, %s or %s failed.", order_id, TABLE_OF_CHECK, TABLE_NOW, exc_info=True)
        return None


def _table_left(ctx: OperationContext, order_id: UUID) -> dict | None:
    held = answer_if_on(ctx, TABLE_OF_CHECK, {"order_id": str(order_id)})
    last = held.rows[0] if held and held.rows else None
    if last is None or last.table_id is None:
        return None
    try:
        table = answer_if_on(ctx, TABLE_NOW, {"id": str(last.table_id)})
    except NotFound:
        return None
    if table is None:
        return None
    return {"label": table.label, "status_now": table.shown_status, "open_checks": len(table.checks)}
