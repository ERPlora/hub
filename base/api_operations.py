"""Ninja routes of the catalogue of operations: they hold no logic. ``config/api.py`` mounts them."""

from live.ninja import bind, run_operation
from ninja import Query, Router
from ninja.decorators import decorate_view

from base import services
from base.api.assistant import MAX_ASSISTANT_TURN_BODY
from base.queries import operation_search, operations, role_reach
from base.request_body import accept_body_up_to
from base.revalidated import revalidated
from base.schemas.operation_search import OperationFindIn
from base.schemas.operations import (
    OperationCheckIn,
    OperationDescribeIn,
    OperationFormIn,
    OperationNameIn,
    OperationPreviewIn,
    OperationWordsIn,
)

router = Router(tags=["base"])


@bind(router, "base.operation.index", "/operations")
async def operation_index(request):
    return await run_operation(request, operations.operation_index)


@bind(router, "base.operation.describe", "/operations/describe")
async def operation_describe(request, params: Query[OperationDescribeIn]):
    return await run_operation(request, operations.operation_describe, params)


@bind(router, "base.operation.find", "/operations/find")
async def operation_find(request, params: Query[OperationFindIn]):
    return await run_operation(request, operation_search.operation_find, params)


@bind(router, "base.operation.words", "/operations/words")
async def operation_words(request, params: Query[OperationWordsIn]):
    return await run_operation(request, operations.operation_words_get, params)


# The form changes only with a release: the browser keeps it and asks again whether it changed (304 if not).
@bind(router, "base.operation.form", "/operations/form")
async def operation_form(request, params: Query[OperationFormIn]):
    return revalidated(request, await run_operation(request, operations.operation_form_get, params))


@bind(router, "base.operation.name", "/operations/name")
async def operation_name(request, params: Query[OperationNameIn]):
    return await run_operation(request, operations.operation_name, params)


# The data of a write may bring a file the person attached in the chat, as the turn that asked for it did.
@bind(router, "base.operation.check", "/operations/check")
@decorate_view(accept_body_up_to(MAX_ASSISTANT_TURN_BODY))
async def operation_check(request, data: OperationCheckIn):
    return await run_operation(request, services.operation_check.check_operation, data)


@bind(router, "base.operation.reach", "/operations/reach")
async def operation_reach(request):
    return await run_operation(request, role_reach.operation_reach)


@bind(router, "base.operation.preview", "/operations/preview")
async def operation_preview(request, params: Query[OperationPreviewIn]):
    return await run_operation(request, operations.operation_preview, params)
