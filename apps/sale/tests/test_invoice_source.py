"""What Sales gives Invoicing to issue the document of a sale (INVOICE-F01, F02, F06): the sale as it was charged and
each line with what it was worth at its own price before any discount, by its id or its number; and to issue the
rectifying invoice of a refund (INVOICE-F09): the refund with what comes back and its sale. Only the system asks for
them; the sale stays held until the issue that asked ends (``test_concurrency``)."""

from decimal import Decimal

import pytest
from live.context import OperationContext, system_context
from live.errors import NotFound, PermissionDenied
from live.operations import get

from apps.sale.models.refunds import Refund
from apps.sale.models.sales import Sale
from apps.sale.tests.conftest import HUB_DB, A, B, charged_with_voucher, run
from base.models import Membership
from base.permissions import permissions_of_role
from base.tenancy.context import use_hub

pytestmark = HUB_DB

SOURCE = "sale.sale.invoice_source"
REFUND_SOURCE = "sale.refund.invoice_source"
INVOICE_RECIPIENT = {
    "customer_name": "Carpintería Lema SL",
    "customer_tax_id": "B12345674",
    "customer_address": "Calle Mayor 1, Madrid",
}


def source_of(scope=A, **ref):
    return run(SOURCE, ref, system_context(scope))


def refund_source_of(refund_id, scope=A):
    return run(REFUND_SOURCE, {"refund_id": str(refund_id)}, system_context(scope))


def refunded(sale: Sale, amount: int, *lines: tuple[str, str], reason: str = "Broken") -> Refund:
    """A refund of ``amount`` cents of ``sale`` by its card, with the lines named by product (name, quantity)."""
    by_name = {line.name: line.id for line in sale.lines.all()}
    answer = run(
        "sale.sale.refund",
        {
            "sale_id": str(sale.id),
            "reason": reason,
            "allocations": [{"payment_id": str(sale.payments.get().id), "amount": amount}],
            "lines": [{"line_id": str(by_name[name]), "quantity": quantity} for name, quantity in lines],
        },
    )
    return Refund.objects.get(pk=answer.refund_id)


@pytest.fixture
def charged(product) -> Sale:
    """Two coffees at 10 % off, 0.532 kg of prawns and a comp, with 5 % off the whole check, charged by card."""
    product()
    product("Prawns", "PRW", 2400, "restaurant.food", unit="kg")
    product("Wax", "WAX", 605, "product.generic")
    order = run(
        "sale.order.open",
        {
            "lines": [
                {"product": "COF", "quantity": "2"},
                {"product": "PRW", "quantity": "0.532"},
                {"product": "WAX", "is_gift": True, "gift_reason": "Birthday"},
            ]
        },
    )
    coffee = next(line for line in order.lines if line.sku == "COF")
    ref = {"order_id": str(order.id)}
    run("sale.order.set_line_discount", {**ref, "line_id": str(coffee.id), "discount_percent": "10"})
    run("sale.order.set_discount", {**ref, "discount_percent": "5"})
    sale = run("sale.sale.complete", {"idempotency_key": "source-0001", **ref, "payments": [{"method": "card"}]})
    return Sale.objects.get(pk=sale.id)


def as_charged(line) -> tuple:
    """What a line keeps of its charge: how much of what unit, the fiscal key it was charged with and what it cost."""
    return (
        line.id,
        line.name,
        line.quantity,
        line.unit,
        line.line_total,
        line.tax_category_key,
        line.tax_rate,
        line.tax_country_code,
        line.tax_region_code,
        line.tax_rule_id,
        line.tax_components,
    )


def charged_line(line) -> tuple:
    return (*as_charged(line), line.net_amount, line.tax_amount, line.product_id)


def test_invoicing_gets_the_sale_as_it_was_charged(charged):
    source = source_of(sale_id=str(charged.id))
    assert (source.id, source.number, source.business_day, source.charged_at) == (
        charged.id,
        charged.number,
        charged.business_day,
        charged.created_at,
    )
    assert (source.currency, source.tax_included, source.total, source.document_type) == (
        charged.currency,
        True,
        charged.total,
        "ticket",
    )
    assert (source.customer_id, source.customer_name, source.invoice_status) == (None, "", charged.invoice_status)
    assert [charged_line(line) for line in source.lines] == [
        charged_line(line) for line in charged.lines.order_by("position", "id")
    ]


def test_each_line_says_what_it_was_worth_at_its_own_price_before_any_discount(charged):
    worth = {line.name: line.undiscounted for line in source_of(sale_id=str(charged.id)).lines}
    # Two coffees at 1.50 before both discounts; 0.532 kg at 24.00 a kilo, to the cent; a comp was worth nothing.
    assert worth == {"Coffee": 300, "Prawns": 1277, "Wax": 0}


def test_a_line_a_voucher_pays_was_worth_nothing_to_begin_with(haircut, lucia):
    _grant, sale, _cut = charged_with_voucher(haircut, lucia)
    source = source_of(sale_id=str(sale.id))
    assert [line.undiscounted for line in source.lines] == [0]
    assert (source.customer_id, source.customer_name) == (lucia.id, Sale.objects.get(pk=sale.id).customer_name)


def test_invoicing_gets_who_charged_the_sale_and_whose_staff_record_it_was_attributed_to(product):
    product()
    served = "01900000-0000-7000-8000-00000000a7a0"
    data = {"idempotency_key": "source-0003", "lines": [{"product": "COF"}], "payments": [{"method": "card"}]}
    sale = Sale.objects.get(pk=run("sale.sale.complete", {**data, "staff_id": served}).id)
    assert (sale.created_by, str(sale.staff_id)) == ("tester", served)
    source = source_of(sale_id=str(sale.id))
    assert (source.charged_by, source.staff_id) == (sale.created_by, sale.staff_id)


def test_a_sale_charged_as_an_invoice_says_so(product):
    product()
    sale = run(
        "sale.sale.complete",
        {
            "idempotency_key": "source-0002",
            "lines": [{"product": "COF"}],
            "payments": [{"method": "card"}],
            "document_type": "invoice",
            **INVOICE_RECIPIENT,
        },
    )
    source = source_of(sale_id=str(sale.id))
    assert (source.document_type, source.customer_name) == ("invoice", INVOICE_RECIPIENT["customer_name"])


def test_a_sale_says_whether_it_was_voided_and_its_rectification(charged):
    def void_of(source) -> tuple:
        return (source.status, source.voided_at, source.void_reason, source.void_invoice_status)

    assert void_of(source_of(sale_id=str(charged.id))) == ("completed", None, "", "")
    run("sale.sale.void", {"sale_id": str(charged.id), "reason": "Wrong table"})
    voided = Sale.objects.get(pk=charged.id)
    assert void_of(source_of(sale_id=str(charged.id))) == (
        "voided",
        voided.voided_at,
        "Wrong table",
        voided.void_invoice_status,
    )


def test_a_sale_is_found_by_its_number_as_well(charged):
    assert source_of(sale=charged.number).id == charged.id


def test_a_sale_that_does_not_exist_is_not_found(charged):
    with pytest.raises(NotFound) as refused:
        source_of(sale="20261014-9999")
    assert refused.value.code == "sale.sale_not_found"


def test_a_sale_of_another_business_is_not_found_in_this_one(charged, hub_b):
    with use_hub(hub_b), pytest.raises(NotFound):
        source_of(B, sale_id=str(charged.id))
    assert source_of(sale_id=str(charged.id)).id == charged.id


@pytest.mark.parametrize("role", Membership.Role.values)
@pytest.mark.parametrize("name", [SOURCE, REFUND_SOURCE])
def test_no_role_may_ask_for_it_only_the_system(charged, role, name):
    op = get(name)
    assert op.permission not in permissions_of_role(role)
    person = OperationContext(scope=A, actor="ana", permissions=permissions_of_role(role))
    ref = {"refund_id": str(refunded(charged, 100).id)} if name == REFUND_SOURCE else {"sale_id": str(charged.id)}
    with pytest.raises(PermissionDenied):
        op(person, op.input.model_validate(ref))


# ── The refund a rectifying invoice is issued from (INVOICE-F09) ─────────────────────────────────


def test_invoicing_gets_a_refund_with_what_comes_back_and_its_sale(charged):
    refund = refunded(charged, 500, ("Prawns", "0.532"), ("Coffee", "1"), reason="Cold")
    source = refund_source_of(refund.id)
    assert (source.id, source.reason, source.created_at, source.total, source.invoice_status) == (
        refund.id,
        "Cold",
        refund.created_at,
        500,
        refund.invoice_status,
    )
    assert (source.sale_id, source.sale_number, source.sale_total) == (charged.id, charged.number, charged.total)
    # What comes back, in the order of the sale's lines: the coffees were charged before the prawns.
    by_name = {line.name: line for line in charged.lines.all()}
    assert [(item.quantity, as_charged(item.sale_line)) for item in source.lines] == [
        (Decimal("1"), as_charged(by_name["Coffee"])),
        (Decimal("0.532"), as_charged(by_name["Prawns"])),
    ]


def test_a_refund_of_money_only_brings_back_no_line(charged):
    assert refund_source_of(refunded(charged, 100).id).lines == []


def test_what_the_sale_gave_back_counts_its_refunds_up_to_this_one(charged):
    first = refunded(charged, 100)
    second = refunded(charged, 250)
    assert [refund_source_of(refund.id).returned_until_now for refund in (first, second)] == [100, 350]


def test_a_refund_that_does_not_exist_is_not_found(charged):
    with pytest.raises(NotFound) as refused:
        refund_source_of("01999999-0000-7000-8000-000000000000")
    assert refused.value.code == "sale.refund_not_found"


def test_a_refund_of_another_business_is_not_found_in_this_one(charged, hub_b):
    refund = refunded(charged, 100)
    with use_hub(hub_b), pytest.raises(NotFound):
        refund_source_of(refund.id, B)
    assert refund_source_of(refund.id).id == refund.id
