"""Ninja routes of the sale app: each route calls exactly one operation and holds no logic.

No path parameters (as ``apps.demo``): ids travel in the input, because a route takes one parameter,
the operation's input. The reaction to Customers' merge (``sale.customer.reassign``) has no route:
only the platform runs it.
"""

from live.ninja import bind, run_operation
from ninja import Query, Router

from apps.sale import queries, services
from apps.sale.schemas.checkout import CompleteIn, PreviewIn
from apps.sale.schemas.figures import PeriodIn
from apps.sale.schemas.line_allergy import OrderSetLineAllergyIn
from apps.sale.schemas.orders import (
    OrderAddComboLineIn,
    OrderAddLineIn,
    OrderAddOpenLineIn,
    OrderAddServiceLineIn,
    OrderApplyVoucherIn,
    OrderFireIn,
    OrderLineRefIn,
    OrderListIn,
    OrderMergeIn,
    OrderOpenIn,
    OrderRefIn,
    OrderSetAppointmentIn,
    OrderSetDiscountIn,
    OrderSetLabelIn,
    OrderSetStaffIn,
    OrderSetLineDiscountIn,
    OrderSetLineStaffIn,
    OrderSplitIn,
    OrderUpdateLineIn,
    OrderVoidLineIn,
)
from apps.sale.schemas.receipt_emails import ReceiptEmailListIn, SendReceiptEmailIn
from apps.sale.schemas.records import RecordRefIn
from apps.sale.schemas.refunds import RefundByKeyIn, RefundIn
from apps.sale.schemas.sales import (
    LetterheadIn,
    SaleByKeyIn,
    SaleLineListIn,
    SaleListIn,
    SalePrintIn,
    SaleRefIn,
    VoidIn,
)
from apps.sale.schemas.settings import (
    DepartmentIn,
    DepartmentListIn,
    DepartmentRefIn,
    DepartmentUpdateIn,
    PaymentMethodIn,
    PaymentMethodListIn,
    QuickNoteIn,
    QuickNoteListIn,
    QuickNoteRefIn,
    QuickNoteUpdateIn,
    SettingsPatchIn,
)

router = Router(tags=["sale"])


# Sales


@bind(router, "sale.sale.list", "/sale/sales")
async def sale_list(request, params: Query[SaleListIn]):
    return await run_operation(request, queries.sales.list_sales, params)


@bind(router, "sale.sale.payment_methods", "/sale/sales/payment_methods")
async def sale_payment_methods(request, params: Query[PaymentMethodListIn]):
    return await run_operation(request, queries.payment_methods.sale_payment_methods, params)


@bind(router, "sale.sale.get", "/sale/sales/detail")
async def sale_get(request, params: Query[SaleRefIn]):
    return await run_operation(request, queries.sales.get_sale, params)


@bind(router, "sale.sale.by_idempotency_key", "/sale/sales/by_key")
async def sale_by_key(request, params: Query[SaleByKeyIn]):
    return await run_operation(request, queries.sales.sale_by_key, params)


@bind(router, "sale.sale.stats", "/sale/sales/stats")
async def sale_stats(request, params: Query[PeriodIn]):
    return await run_operation(request, queries.figures.stats, params)


@bind(router, "sale.sale.today", "/sale/sales/today")
async def sale_today(request):
    return await run_operation(request, queries.figures.today)


@bind(router, "sale.sale.last_7_days", "/sale/sales/last_7_days")
async def sale_last_7_days(request):
    return await run_operation(request, queries.figures.last_7_days)


@bind(router, "sale.sale.by_staff", "/sale/sales/by_staff")
async def sale_by_staff(request, params: Query[PeriodIn]):
    return await run_operation(request, queries.figures.by_staff, params)


@bind(router, "sale.sale_line.list", "/sale/sale_lines")
async def sale_line_list(request, params: Query[SaleLineListIn]):
    return await run_operation(request, queries.sold_lines.list_sold_lines, params)


@bind(
    router, "sale.sale.complete", "/sale/sales", status=201,
    description="Charges a sale: an open check (all its lines, or some for a partial charge) or loose lines (products "
    "by SKU or name, services by name, open prices by department). What an open check has not sent to the kitchen yet "
    "goes to it first. The sessions of the lines paid with a voucher are spent with it. Payments: cash with what was "
    "handed over, others for the exact amount, or split. The server prices, taxes and numbers it: a ticket up to 3,000 "
    "€; above, or on request, an invoice, which needs the customer's name, tax ID and address. The same "
    "idempotency_key on a retry never charges twice.",
)
async def sale_complete(request, data: CompleteIn):
    return await run_operation(request, services.checkout.complete, data)


@bind(
    router,
    "sale.sale.complete_over_limit",
    "/sale/sales/complete_over_limit",
    status=201,
)
async def sale_complete_over_limit(request, data: CompleteIn):
    return await run_operation(request, services.checkout.complete_over_limit, data)


@bind(router, "sale.sale.void", "/sale/sales/void")
async def sale_void(request, data: VoidIn):
    return await run_operation(request, services.voids.void_sale, data)


@bind(
    router, "sale.sale.print", "/sale/sales/print",
    description="Prints a sale's receipt (or its full invoice) again on the receipt printer, marked as a duplicate, "
    "by the sale's id or number. When it cannot be printed (no receipt printer, its fiscal document still pending) it "
    "fails with the reason. waits_for_device tells whether it waits in the queue for a device to print it.",
)
async def sale_print(request, data: SalePrintIn):
    return await run_operation(request, services.printouts.print_sale, data)


@bind(router, "sale.sale.pdf", "/sale/sales/pdf")
async def sale_pdf(request, params: Query[SalePrintIn]):
    return await run_operation(request, queries.receipt_pdf.sale_pdf, params)


@bind(
    router, "sale.email.send", "/sale/sales/email",
    description="Emails a sale's receipt, as the original or a copy, to one address: from ERPlora's address only to "
    "one of the business's people, who forwards it; from one of the business's own, to anybody. It leaves in a moment "
    "and cannot be called back: sale.email.list tells whether it left. The same attempt_key on a retry never sends "
    "twice.",
)
async def sale_email_send(request, data: SendReceiptEmailIn):
    return await run_operation(request, services.receipt_emails.send_email, data)


@bind(router, "sale.email.list", "/sale/sales/emails")
async def sale_email_list(request, params: Query[ReceiptEmailListIn]):
    return await run_operation(request, queries.receipt_emails.list_emails, params)


@bind(router, "sale.sale.refund", "/sale/sales/refund")
async def sale_refund(request, data: RefundIn):
    return await run_operation(request, services.refunds.refund, data)


@bind(router, "sale.sale.issue_documents", "/sale/sales/issue_documents")
async def sale_issue_documents(request, data: SaleRefIn):
    return await run_operation(request, services.documents.issue_documents, data)


@bind(router, "sale.checkout.preview", "/sale/checkout/preview")
async def checkout_preview(request, params: Query[PreviewIn]):
    return await run_operation(request, queries.checkout.preview, params)


@bind(router, "sale.checkout.steps", "/sale/checkout/steps")
async def checkout_steps(request):
    return await run_operation(request, queries.checkout_steps.checkout_steps)


# Open checks


@bind(router, "sale.order.list", "/sale/orders")
async def order_list(request, params: Query[OrderListIn]):
    return await run_operation(request, queries.orders.list_orders, params)


@bind(router, "sale.order.get", "/sale/orders/detail")
async def order_get(request, params: Query[OrderRefIn]):
    return await run_operation(request, queries.orders.get_order, params)


@bind(router, "sale.order.open", "/sale/orders", status=201)
async def order_open(request, data: OrderOpenIn):
    return await run_operation(request, services.orders.open_order, data)


@bind(router, "sale.order.add_line", "/sale/orders/add_line")
async def order_add_line(request, data: OrderAddLineIn):
    return await run_operation(request, services.order_lines.add_line, data)


@bind(router, "sale.order.add_open_line", "/sale/orders/add_open_line")
async def order_add_open_line(request, data: OrderAddOpenLineIn):
    return await run_operation(request, services.order_lines.add_open_line, data)


@bind(
    router, "sale.order.add_service_line", "/sale/orders/add_service_line",
    description="Adds a service of Services (by id or name) to an open check, whose id sale.order.list gives. A "
    "fixed-price service takes its price; one without it needs the amount charged, within its minimum and maximum.",
)
async def order_add_service_line(request, data: OrderAddServiceLineIn):
    return await run_operation(request, services.order_lines.add_service_line, data)


@bind(
    router, "sale.order.add_combo_line", "/sale/orders/add_combo_line",
    description="Adds a menu of Menus (by id or name) to an open check, whose id sale.order.list gives, with the "
    "dishes picked in each course. Menus checks the courses and prices it: its closed price plus the supplements, "
    "frozen on the line; the kitchen receives its dishes.",
)
async def order_add_combo_line(request, data: OrderAddComboLineIn):
    return await run_operation(request, services.order_lines.add_combo_line, data)


@bind(
    router, "sale.order.apply_voucher", "/sale/orders/apply_voucher",
    description="Pays a line of a service of an open check with one session of a customer's voucher, one unit per "
    "line: the session is held for the line, charged at 0. The check's id comes from sale.order.list, its line's from "
    "sale.order.get and the voucher's from service.grant.tender_options. The sale must then be charged to the "
    "voucher's owner.",
)
async def order_apply_voucher(request, data: OrderApplyVoucherIn):
    return await run_operation(request, services.line_vouchers.apply_voucher, data)


@bind(
    router, "sale.order.remove_voucher", "/sale/orders/remove_voucher",
    description="Undoes the voucher of a line of an open check: its session goes back to the voucher and the line is "
    "charged at its price again. The check's id comes from sale.order.list and its line's from sale.order.get. Only "
    "before the sale is charged.",
)
async def order_remove_voucher(request, data: OrderLineRefIn):
    return await run_operation(request, services.line_vouchers.remove_voucher, data)


@bind(router, "sale.order.update_line", "/sale/orders/update_line")
async def order_update_line(request, data: OrderUpdateLineIn):
    return await run_operation(request, services.order_lines.update_line, data)


@bind(router, "sale.order.set_line_staff", "/sale/orders/set_line_staff")
async def order_set_line_staff(request, data: OrderSetLineStaffIn):
    return await run_operation(request, services.order_lines.set_line_staff, data)


@bind(router, "sale.order.set_line_allergy", "/sale/orders/set_line_allergy")
async def order_set_line_allergy(request, data: OrderSetLineAllergyIn):
    return await run_operation(request, services.line_allergy.set_line_allergy, data)


@bind(router, "sale.order.split_line", "/sale/orders/split_line")
async def order_split_line(request, data: OrderLineRefIn):
    return await run_operation(request, services.order_lines.split_line, data)


@bind(router, "sale.order.remove_line", "/sale/orders/remove_line")
async def order_remove_line(request, data: OrderLineRefIn):
    return await run_operation(request, services.order_lines.remove_line, data)


@bind(router, "sale.order.void_line", "/sale/orders/void_line")
async def order_void_line(request, data: OrderVoidLineIn):
    return await run_operation(request, services.order_lines.void_line, data)


@bind(router, "sale.order.fire", "/sale/orders/fire")
async def order_fire(request, data: OrderFireIn):
    return await run_operation(request, services.order_actions.fire, data)


@bind(
    router, "sale.order.print_bill", "/sale/orders/print_bill",
    description="Prints the bill of an open check for the table (not an invoice: no number, no payment) on the "
    "receipt printer, once per call. When it cannot be printed it fails with the reason. waits_for_device tells "
    "whether it waits in the queue for a device to print it. Its table shows on the floor plan that the bill was "
    "requested until the check is charged in full.",
)
async def order_print_bill(request, data: OrderRefIn):
    return await run_operation(request, services.printouts.print_bill, data)


@bind(router, "sale.order.note_bill", "/sale/orders/note_bill")
async def order_note_bill(request, data: OrderRefIn):
    return await run_operation(request, services.printouts.note_bill, data)


@bind(router, "sale.order.split", "/sale/orders/split")
async def order_split(request, data: OrderSplitIn):
    return await run_operation(request, services.order_actions.split, data)


@bind(router, "sale.order.merge", "/sale/orders/merge")
async def order_merge(request, data: OrderMergeIn):
    return await run_operation(request, services.order_actions.merge, data)


@bind(router, "sale.order.void", "/sale/orders/void")
async def order_void(request, data: OrderRefIn):
    return await run_operation(request, services.order_actions.void_order, data)


@bind(router, "sale.order.void_ordered", "/sale/orders/void_ordered")
async def order_void_ordered(request, data: OrderRefIn):
    return await run_operation(request, services.order_actions.void_ordered, data)


@bind(router, "sale.order.set_discount", "/sale/orders/set_discount")
async def order_set_discount(request, data: OrderSetDiscountIn):
    return await run_operation(request, services.discounts.set_discount, data)


@bind(
    router, "sale.order.set_discount_over_limit", "/sale/orders/set_discount_over_limit"
)
async def order_set_discount_over_limit(request, data: OrderSetDiscountIn):
    return await run_operation(request, services.discounts.set_discount_over_limit, data)


@bind(router, "sale.order.set_line_discount", "/sale/orders/set_line_discount")
async def order_set_line_discount(request, data: OrderSetLineDiscountIn):
    return await run_operation(request, services.discounts.set_line_discount, data)


@bind(
    router,
    "sale.order.set_line_discount_over_limit",
    "/sale/orders/set_line_discount_over_limit",
)
async def order_set_line_discount_over_limit(request, data: OrderSetLineDiscountIn):
    return await run_operation(request, services.discounts.set_line_discount_over_limit, data)


@bind(router, "sale.order.set_label", "/sale/orders/set_label")
async def order_set_label(request, data: OrderSetLabelIn):
    return await run_operation(request, services.order_actions.set_label, data)


@bind(router, "sale.order.set_staff", "/sale/orders/set_staff")
async def order_set_staff(request, data: OrderSetStaffIn):
    return await run_operation(request, services.order_actions.set_staff, data)


@bind(router, "sale.order.set_appointment", "/sale/orders/set_appointment")
async def order_set_appointment(request, data: OrderSetAppointmentIn):
    return await run_operation(request, services.order_actions.set_appointment, data)


# Payment methods and settings


@bind(router, "sale.payment_method.list", "/sale/payment_methods")
async def payment_method_list(request, params: Query[PaymentMethodListIn]):
    return await run_operation(request, queries.payment_methods.list_payment_methods, params)


@bind(router, "sale.payment_method.create", "/sale/payment_methods", status=201)
async def payment_method_create(request, data: PaymentMethodIn):
    return await run_operation(request, services.settings.create_payment_method, data)


@bind(router, "sale.settings.get", "/sale/settings")
async def settings_get(request):
    return await run_operation(request, queries.settings.get_settings)


@bind(router, "sale.settings.update", "/sale/settings")
async def settings_update(request, data: SettingsPatchIn):
    return await run_operation(request, services.settings.update_settings, data)


@bind(router, "sale.pos_settings.get", "/sale/pos_settings")
async def pos_settings_get(request):
    return await run_operation(request, queries.settings.get_pos_settings)


@bind(router, "sale.letterhead.get", "/sale/letterhead")
async def letterhead_get(request, params: Query[LetterheadIn]):
    return await run_operation(request, queries.letterhead.get_letterhead, params)


# Departments and quick notes


@bind(router, "sale.department.list", "/sale/departments")
async def department_list(request, params: Query[DepartmentListIn]):
    return await run_operation(request, queries.departments.list_departments, params)


@bind(router, "sale.department.get", "/sale/departments/detail")
async def department_detail(request, params: Query[DepartmentRefIn]):
    return await run_operation(request, queries.departments.get_department, params)


@bind(router, "sale.department.create", "/sale/departments", status=201)
async def department_create(request, data: DepartmentIn):
    return await run_operation(request, services.settings.create_department, data)


@bind(router, "sale.department.update", "/sale/departments/update")
async def department_update(request, data: DepartmentUpdateIn):
    return await run_operation(request, services.settings.update_department, data)


@bind(router, "sale.department.delete", "/sale/departments/delete")
async def department_delete(request, data: DepartmentRefIn):
    return await run_operation(request, services.settings.delete_department, data)


@bind(router, "sale.quick_note.list", "/sale/quick_notes")
async def quick_note_list(request, params: Query[QuickNoteListIn]):
    return await run_operation(request, queries.departments.list_quick_notes, params)


@bind(router, "sale.quick_note.get", "/sale/quick_notes/detail")
async def quick_note_detail(request, params: Query[QuickNoteRefIn]):
    return await run_operation(request, queries.departments.get_quick_note, params)


@bind(router, "sale.quick_note.create", "/sale/quick_notes", status=201)
async def quick_note_create(request, data: QuickNoteIn):
    return await run_operation(request, services.settings.create_quick_note, data)


@bind(router, "sale.quick_note.update", "/sale/quick_notes/update")
async def quick_note_update(request, data: QuickNoteUpdateIn):
    return await run_operation(request, services.settings.update_quick_note, data)


@bind(router, "sale.quick_note.delete", "/sale/quick_notes/delete")
async def quick_note_delete(request, data: QuickNoteRefIn):
    return await run_operation(request, services.settings.delete_quick_note, data)


# The business day and refunds


@bind(router, "sale.business_day.get", "/sale/business_day")
async def business_day(request):
    return await run_operation(request, queries.business.business_day)


@bind(
    router, "sale.refund.list", "/sale/refunds",
    description="Lists the refunds of a sale, newest first, with their amount, reason and who made them. "
    "sale.sale.list finds the sale.",
)
async def refund_list(request, params: Query[SaleRefIn]):
    return await run_operation(request, queries.refunds.list_refunds, params)


@bind(
    router, "sale.refund.options", "/sale/refunds/options",
    description="What a sale can still give back: for each tender, what it charged, what it already returned, what is "
    "left and whether it can go back through its own method; for each line, the units returned and left; and what else "
    "goes back when nothing is left to refund (the sale's tip). sale.sale.refund makes the refund.",
)
async def refund_options(request, params: Query[SaleRefIn]):
    return await run_operation(request, queries.refunds.refund_options, params)


@bind(router, "sale.refund.by_idempotency_key", "/sale/refunds/by_key")
async def refund_by_key(request, params: Query[RefundByKeyIn]):
    return await run_operation(request, queries.refunds.refund_by_key, params)


@bind(router, "sale.record.get", "/sale/records/name")
async def record_name(request, params: Query[RecordRefIn]):
    return await run_operation(request, queries.records.get_record, params)
