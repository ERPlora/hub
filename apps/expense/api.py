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
    SupplierListIn,
    SupplierPatchIn,
    SupplierRefIn,
)
from apps.expense.schemas.settings import SettingsPatchIn
from apps.expense.schemas.bank import (
    CandidatesIn,
    ChargeLinkIn,
    ChargeListIn,
    ChargeSummaryIn,
    ChargeRefIn,
    ChargeUploadIn,
    StatementImportIn,
    StatementListIn,
    StatementRefIn,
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
    if request.headers.get("Accept", "").strip() == "application/json":
        return await run_operation(request, queries.expenses.expense_file, params)
    # The route streams the document itself.
    params.content = False
    described = await run_operation(request, queries.expenses.expense_file, params)
    return await sync_to_async(documents.streamed)(request.hub.id, described.model_dump(), inline=params.inline)


@bind(router, "expense.expense.upload", "/expense/expenses/upload")
@decorate_view(accept_body_up_to(MAX_FILE_BODY))
async def expense_upload(request, data: ExpenseUploadIn):
    return await run_operation(request, services.uploads.upload, data)


@bind(router, "expense.expense.update", "/expense/expenses/update")
async def expense_update(request, data: ExpensePatchIn):
    return await run_operation(request, services.edits.update, data)


@bind(
    router, "expense.expense.confirm", "/expense/expenses/confirm",
    description="Confirms a received invoice or receipt that was reviewed, by its id: it gets its place in the year's "
    "register, the card of who issued it is filed and from then on it counts. One that looks like an expense already "
    "there is refused unless other_invoice is true: it is a different one.",
)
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


@bind(router, "expense.balance.payable", "/expense/balance/payable")
async def balance_payable(request):
    return await run_operation(request, queries.balance.payable)


@bind(router, "expense.folder.list", "/expense/folder")
async def folder_list(request, params: Query[FolderIn]):
    return await run_operation(request, queries.folder.folder_list, params)


@bind(router, "expense.charge.list", "/expense/bank/charges")
async def charge_list(request, params: Query[ChargeListIn]):
    return await run_operation(request, queries.bank.charge_list, params)


@bind(router, "expense.statement.list", "/expense/bank/statements")
async def statement_list(request, params: Query[StatementListIn]):
    return await run_operation(request, queries.bank.statement_list, params)


@bind(router, "expense.statement.import", "/expense/bank/statements/import")
async def statement_import(request, data: StatementImportIn):
    return await run_operation(request, services.statements.import_statement, data)


@bind(router, "expense.statement.upload", "/expense/bank/statements/upload")
@decorate_view(accept_body_up_to(MAX_FILE_BODY))
async def statement_upload(request, data: ExpenseUploadIn):
    return await run_operation(request, services.statement_reading.upload, data)


@bind(router, "expense.statement.delete", "/expense/bank/statements/delete")
async def statement_delete(request, data: StatementRefIn):
    return await run_operation(request, services.statements.delete_statement, data)


@bind(router, "expense.charge.upload_invoice", "/expense/bank/charges/upload_invoice")
@decorate_view(accept_body_up_to(MAX_FILE_BODY))
async def charge_upload_invoice(request, data: ChargeUploadIn):
    return await run_operation(request, services.charges.upload_invoice, data)


@bind(router, "expense.charge.mark_not_needed", "/expense/bank/charges/mark_not_needed")
async def charge_mark_not_needed(request, data: ChargeRefIn):
    return await run_operation(request, services.charges.mark_not_needed, data)


@bind(router, "expense.charge.mark_needed", "/expense/bank/charges/mark_needed")
async def charge_mark_needed(request, data: ChargeRefIn):
    return await run_operation(request, services.charges.mark_needed, data)


@bind(router, "expense.charge.unmatch", "/expense/bank/charges/unmatch")
async def charge_unmatch(request, data: ChargeRefIn):
    return await run_operation(request, services.charges.unmatch, data)


@bind(router, "expense.charge.candidates", "/expense/bank/charges/candidates")
async def charge_candidates(request, params: Query[CandidatesIn]):
    return await run_operation(request, queries.bank.candidates, params)


@bind(router, "expense.charge.summary", "/expense/bank/charges/summary")
async def charge_summary(request, params: Query[ChargeSummaryIn]):
    return await run_operation(request, queries.bank.charge_summary, params)


@bind(router, "expense.charge.link", "/expense/bank/charges/link")
async def charge_link(request, data: ChargeLinkIn):
    return await run_operation(request, services.charges.link, data)


@bind(router, "expense.settings.get", "/expense/settings")
async def settings_get(request):
    return await run_operation(request, queries.settings.get_settings)


@bind(router, "expense.settings.update", "/expense/settings/update")
async def settings_update(request, data: SettingsPatchIn):
    return await run_operation(request, services.settings.update_settings, data)
