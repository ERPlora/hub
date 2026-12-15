"""What a write of Sales takes by the words a person said, found as that write finds it (BASE-F97): a section and a
quick note the till's settings change, the section, the service, the menu and the dishes of a line, and the payment
method and the customer of a charge. The assistant's card names what each one finds, and a write that takes one as its own datum checks it with the
same read before its card: words several records fit, or none, draw no card and the model asks which one. No tool and
no route: each read takes its data by the names its writes give them."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.customer.queries.said import said_customer
from apps.sale.queries.departments import find_department, find_quick_note, line_department
from apps.sale.queries.other_apps import call_app
from apps.sale.queries.payment_methods import find_method
from apps.sale.queries.service_lines import offered_service
from apps.sale.schemas.said import (
    ChargeCustomerIn,
    FoundOut,
    LineDepartmentIn,
    LineDishIn,
    LineMenuIn,
    LineServiceIn,
    MethodSaidIn,
)
from apps.sale.schemas.settings import DepartmentRefIn, QuickNoteRefIn
from base.permissions import require_any

NOTHING_SAID = {"id": None, "name": ""}
TAKE_PAYMENT = "sale.take_payment"
#: What each write of a check's lines asks, one of them: adding to a check, charging, and charging over the discount
#: limit. Whoever holds none is never told which menu or dish the words name.
SELLING = ("sale.add_sale", TAKE_PAYMENT, "sale.discount_over_limit")
#: Who may charge: at the till, or over the discount limit as a manager.
CHARGING = (TAKE_PAYMENT, "sale.discount_over_limit")


@operation(
    "sale.department.find",
    kind="query",
    permission="sale.view_sale",
    input=DepartmentRefIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_department(ctx: OperationContext, data: DepartmentRefIn) -> dict:
    """The section of the open price a change of the settings takes."""
    department = find_department(data.id, data.department)
    return {"id": department.pk, "name": department.name}


@operation(
    "sale.quick_note.find",
    kind="query",
    permission="sale.view_sale",
    input=QuickNoteRefIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_quick_note(ctx: OperationContext, data: QuickNoteRefIn) -> dict:
    """The quick note a change of the settings takes."""
    note = find_quick_note(data.id, data.quick_note)
    return {"id": note.pk, "name": note.text}


@operation(
    "sale.order_line.department",
    kind="query",
    permission="sale.view_sale",
    input=LineDepartmentIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_line_department(ctx: OperationContext, data: LineDepartmentIn) -> dict:
    """The section an open-price line is charged at; none said, none (it goes at a tax category)."""
    department = line_department(data)
    return NOTHING_SAID if department is None else {"id": department.pk, "name": department.name}


@operation(
    "sale.order_line.service",
    kind="query",
    permission="sale.view_sale",
    input=LineServiceIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_line_service(ctx: OperationContext, data: LineServiceIn) -> dict:
    """The service of Services a line sells."""
    service = offered_service(ctx, data.service_id, data.service)
    return {"id": service.id, "name": service.name}


@operation(
    "sale.order_line.menu",
    kind="query",
    permission=None,
    input=LineMenuIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_line_menu(ctx: OperationContext, data: LineMenuIn) -> dict:
    """The menu of Menus a line sells, as Menus finds it to price the line."""
    require_any(ctx, SELLING)
    menu = call_app(ctx, "combo.combo.get", {"id": data.combo_id, "combo": data.combo}, "sale.combo_unavailable")
    return {"id": menu.id, "name": menu.name}


@operation(
    "sale.order_line.dish",
    kind="query",
    permission=None,
    input=LineDishIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_line_dish(ctx: OperationContext, data: LineDishIn) -> dict:
    """A dish picked for the menu of a line, as Menus finds it to price the line (``combo.option.get``)."""
    require_any(ctx, SELLING)
    said = {"combo_id": data.combo_id, "combo": data.combo, "group": data.group, "product": data.product}
    dish = call_app(ctx, "combo.option.get", said, "sale.combo_unavailable")
    return {"id": dish.id, "name": dish.product_name}


@operation(
    "sale.payment_method.find",
    kind="query",
    permission="sale.view_sale",
    input=MethodSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_method(ctx: OperationContext, data: MethodSaidIn) -> dict:
    """The payment method a tender of a charge is paid with."""
    method = find_method(data.method_id, data.method)
    return {"id": method.pk, "name": method.display_name}


@operation(
    "sale.sale.customer",
    kind="query",
    permission="sale.view_sale",
    input=ChargeCustomerIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_charge_customer(ctx: OperationContext, data: ChargeCustomerIn) -> dict:
    """The customer a charge is for; none said, none (a check is charged to the customer it has)."""
    # A charge puts its customer on the sale with no permission of Customers, and the card of one over the discount
    # limit is drawn for whoever waits for a manager's approval: only whoever may charge hears who is named.
    if data.customer_id is not None or data.customer:
        require_any(ctx, CHARGING)
    return said_customer(ctx, data.customer_id, data.customer)
