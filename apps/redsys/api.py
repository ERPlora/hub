"""Ninja routes of Redsys: each route calls exactly one operation and holds no logic."""

from live.ninja import bind, run_operation
from ninja import Query, Router

from apps.redsys import queries, services
from apps.redsys.schemas.listing import PaymentListIn, PaymentRefIn
from apps.redsys.schemas.receipts import PrintIn
from apps.redsys.schemas.refunds import SettleIn
from apps.redsys.schemas.settings import KeyIn, SettingsIn

router = Router(tags=["redsys"])


@bind(router, "redsys.settings.get", "/redsys/settings")
async def settings_get(request):
    return await run_operation(request, queries.settings.get_settings)


@bind(
    router, "redsys.settings.update", "/redsys/settings",
    description="Changes the Redsys settings, the bank's online terminal customers pay their table's check with: the "
    "merchant code, the terminal, the test or live environment, and whether customers pay their check by card from "
    "their table's page. Only what is sent changes. The secret key is not among them: it is typed in Redsys › "
    "Settings.",
)
async def settings_update(request, data: SettingsIn):
    return await run_operation(request, services.settings.update_settings, data)


@bind(router, "redsys.settings.set_key", "/redsys/settings/key")
async def settings_set_key(request, data: KeyIn):
    return await run_operation(request, services.settings.set_key, data)


@bind(router, "redsys.payment.list", "/redsys/payments")
async def payment_list(request, params: Query[PaymentListIn]):
    return await run_operation(request, queries.listing.list_payments, params)


@bind(router, "redsys.payment.get", "/redsys/payments/detail")
async def payment_get(request, params: Query[PaymentRefIn]):
    return await run_operation(request, queries.listing.get_payment, params)


@bind(router, "redsys.payment.receipt", "/redsys/payments/receipt")
async def payment_receipt(request, params: Query[PaymentRefIn]):
    return await run_operation(request, queries.receipts.receipt, params)


@bind(router, "redsys.payment.count_to_print", "/redsys/payments/count_to_print")
async def payment_count_to_print(request):
    return await run_operation(request, queries.listing.count_to_print)


@bind(
    router, "redsys.payment.print_receipt", "/redsys/payments/print_receipt",
    description="Prints the receipt of an online payment from a table's QR, by its id from redsys.payment.list, on "
    "the business's receipt device: the original while it is still pending, a duplicate after. Without a receipt "
    "device, or with its fiscal document still pending, it fails with the reason and nothing is queued. "
    "waits_for_device tells whether it waits in the queue for a device to print it. It creates no fiscal document.",
)
async def payment_print_receipt(request, data: PrintIn):
    return await run_operation(request, services.receipts.print_receipt, data)


@bind(router, "redsys.payment.mark_paid", "/redsys/payments/mark_paid")
async def payment_mark_paid(request, data: PaymentRefIn):
    return await run_operation(request, services.decisions.mark_paid, data)


@bind(router, "redsys.payment.mark_not_paid", "/redsys/payments/mark_not_paid")
async def payment_mark_not_paid(request, data: PaymentRefIn):
    return await run_operation(request, services.decisions.mark_not_paid, data)


@bind(router, "redsys.refund.get", "/redsys/refunds/detail")
async def refund_get(request, params: Query[SettleIn]):
    return await run_operation(request, queries.refunds.get_refund, params)


@bind(router, "redsys.refund.count_pending", "/redsys/refunds/count_pending")
async def refund_count_pending(request):
    return await run_operation(request, queries.refunds.count_pending)


@bind(
    router, "redsys.refund.retry", "/redsys/refunds/retry",
    description="Asks Redsys again, once, for one refund of an online payment that Redsys refused or did not answer, "
    "by its id from the refunds of redsys.payment.get. When Redsys did not answer, the first request may have reached "
    "it: the money goes back twice if it was already made, which Redsys's portal shows. A refund made or on its way is "
    "refused.",
)
async def refund_retry(request, data: SettleIn):
    return await run_operation(request, services.refund_decisions.retry, data)


@bind(router, "redsys.refund.mark_done", "/redsys/refunds/mark_done")
async def refund_mark_done(request, data: SettleIn):
    return await run_operation(request, services.refund_decisions.mark_done, data)
