"""Ninja routes of the catalogue of operations: they hold no logic. ``config/api.py`` mounts them."""

from live.ninja import bind, run_operation
from ninja import Query, Router

from base.queries import operations
from base.schemas.operations import OperationDescribeIn

router = Router(tags=["base"])


@bind(router, "base.operation.index", "/operations")
async def operation_index(request):
    return await run_operation(request, operations.operation_index)


@bind(router, "base.operation.describe", "/operations/describe")
async def operation_describe(request, params: Query[OperationDescribeIn]):
    return await run_operation(request, operations.operation_describe, params)
