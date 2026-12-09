"""Ninja routes of the expense app: each route calls exactly one operation.

No path parameters: an expense's or a supplier's ``id`` travels in the input (query string on GET, body on POST). The
document of an expense is streamed as Files streams a file, unless only JSON is accepted.
"""

from asgiref.sync import sync_to_async
from live.ninja import bind, run_operation
from ninja import Query, Router
from ninja.decorators import decorate_view

from apps.expense import documents, queries, services
from apps.expense.schemas import (
    BalanceIn,
    ConfirmIn,
    ExpenseFileIn,
    ExpenseListIn,
    ExpensePatchIn,
    ExpenseRefIn,
    ExpenseUploadIn,
    FolderIn,
    SettingsPatchIn,
    SupplierListIn,
    SupplierPatchIn,
    SupplierRefIn,
)
from base.api.files import MAX_FILE_BODY
from base.request_body import accept_body_up_to

router = Router(tags=["expense"])

_STREAMED = {
    "responses": {
        200: {
            "description": "The document's bytes (shown when `inline` and its type can be shown), or the operation's "
            "JSON when only JSON is accepted.",
            "content": {"application/octet-stream": {"schema": {"type": "string", "format": "binary"}}},
        }
    }
}


@bind(router, "expense.expense.list", "/expense/expenses")
async def expense_list(request, params: Query[ExpenseListIn]):
    return await run_operation(request, queries.expenses.expense_list, params)


@bind(router, "expense.expense.get", "/expense/expenses/detail")
async def expense_get(request, params: Query[ExpenseRefIn]):
    return await run_operation(request, queries.expenses.expense_get, params)


@bind(router, "expense.expense.file", "/expense/expenses/file", openapi_extra=_STREAMED)
async def expense_file(request, params: Query[ExpenseFileIn]):
    described = await run_operation(request, queries.expenses.expense_file, params)
    if request.headers.get("Accept", "").strip() == "application/json":
        return described
    return await sync_to_async(documents.streamed)(request.hub.id, described.model_dump(), inline=params.inline)


@bind(router, "expense.expense.upload", "/expense/expenses/upload")
@decorate_view(accept_body_up_to(MAX_FILE_BODY))
async def expense_upload(request, data: ExpenseUploadIn):
    return await run_operation(request, services.uploads.upload, data)


@bind(router, "expense.expense.update", "/expense/expenses/update")
async def expense_update(request, data: ExpensePatchIn):
    return await run_operation(request, services.edits.update, data)


@bind(router, "expense.expense.confirm", "/expense/expenses/confirm")
async def expense_confirm(request, data: ConfirmIn):
    return await run_operation(request, services.confirmation.confirm, data)


@bind(router, "expense.expense.discard", "/expense/expenses/discard")
async def expense_discard(request, data: ExpenseRefIn):
    return await run_operation(request, services.uploads.discard, data)


@bind(router, "expense.expense.mark_paid", "/expense/expenses/mark_paid")
async def expense_mark_paid(request, data: ExpenseRefIn):
    return await run_operation(request, services.edits.mark_paid, data)


@bind(router, "expense.reading.retry", "/expense/expenses/read_again")
async def expense_read_again(request, data: ExpenseRefIn):
    return await run_operation(request, services.reading.retry, data)


@bind(router, "expense.supplier.list", "/expense/suppliers")
async def supplier_list(request, params: Query[SupplierListIn]):
    return await run_operation(request, queries.suppliers.supplier_list, params)


@bind(router, "expense.supplier.get", "/expense/suppliers/detail")
async def supplier_get(request, params: Query[SupplierRefIn]):
    return await run_operation(request, queries.suppliers.supplier_get, params)


@bind(router, "expense.supplier.update", "/expense/suppliers/update")
async def supplier_update(request, data: SupplierPatchIn):
    return await run_operation(request, services.suppliers.supplier_update, data)


@bind(router, "expense.balance.summary", "/expense/balance")
async def balance_summary(request, params: Query[BalanceIn]):
    return await run_operation(request, queries.balance.summary, params)


@bind(router, "expense.balance.breakdown", "/expense/balance/breakdown")
async def balance_breakdown(request, params: Query[BalanceIn]):
    return await run_operation(request, queries.balance.breakdown, params)


@bind(router, "expense.folder.list", "/expense/folder")
async def folder_list(request, params: Query[FolderIn]):
    return await run_operation(request, queries.folder.folder_list, params)


@bind(router, "expense.settings.get", "/expense/settings")
async def settings_get(request):
    return await run_operation(request, queries.settings.get_settings)


@bind(router, "expense.settings.update", "/expense/settings/update")
async def settings_update(request, data: SettingsPatchIn):
    return await run_operation(request, services.settings.update_settings, data)
