"""Ninja routes of the catalogue of operations: they hold no logic. ``config/api.py`` mounts them."""

from django.http import HttpResponse
from live.ninja import bind, run_operation
from ninja import Query, Router

from base import release_cache
from base.queries import operation_search, operations, role_reach
from base.schemas.operation_search import OperationFindIn
from base.schemas.operations import OperationDescribeIn, OperationNameIn, OperationPreviewIn, OperationWordsIn

router = Router(tags=["base"])


@bind(router, "base.operation.index", "/operations")
async def operation_index(request):
    return await run_operation(request, operations.operation_index)


@bind(router, "base.operation.describe", "/operations/describe")
async def operation_describe(request, response: HttpResponse, params: Query[OperationDescribeIn]):
    told = await run_operation(request, operations.operation_describe, params)
    return release_cache.kept_by_release(request, response, told)


@bind(router, "base.operation.find", "/operations/find")
async def operation_find(request, params: Query[OperationFindIn]):
    return await run_operation(request, operation_search.operation_find, params)


@bind(router, "base.operation.words", "/operations/words")
async def operation_words(request, params: Query[OperationWordsIn]):
    return await run_operation(request, operations.operation_words_get, params)


@bind(router, "base.operation.name", "/operations/name")
async def operation_name(request, params: Query[OperationNameIn]):
    return await run_operation(request, operations.operation_name, params)


@bind(router, "base.operation.reach", "/operations/reach")
async def operation_reach(request):
    return await run_operation(request, role_reach.operation_reach)


@bind(router, "base.operation.preview", "/operations/preview")
async def operation_preview(request, params: Query[OperationPreviewIn]):
    return await run_operation(request, operations.operation_preview, params)
