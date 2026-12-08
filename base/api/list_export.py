"""The route of the download of a list: a read, its list's params and its table's columns in the query as JSON."""

from live.ninja import bind, run_operation
from ninja import Query, Router

from base import queries
from base.schemas.list_export import ListExportIn

router = Router()


@bind(router, "base.list.export", "/lists/export")
async def list_export(request, params: Query[ListExportIn]):
    return await run_operation(request, queries.list_export.list_export, params)
