"""What Sales gives Invoicing to issue the document of a sale (INVOICE-F01, F02, F06): the sale as it was charged and
each line with what it was worth at its own price before any discount, by its id or its number. Only the system asks
for it; the sale stays held until the issue that asked for it ends (``test_concurrency``)."""

import pytest
from live.context import OperationContext, system_context
from live.errors import NotFound, PermissionDenied
from live.operations import get

from apps.sale.models.sales import Sale
from apps.sale.tests.conftest import HUB_DB, A, B, charged_with_voucher, run
from base.models import Membership
from base.permissions import permissions_of_role
from base.tenancy.context import use_hub

pytestmark = HUB_DB

SOURCE = "sale.sale.invoice_source"
INVOICE_RECIPIENT = {
    "customer_name": "Carpintería Lema SL",
    "customer_tax_id": "B12345674",
    "customer_address": "Calle Mayor 1, Madrid",
}


def source_of(scope=A, **ref):
    return run(SOURCE, ref, system_context(scope))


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


def charged_line(line) -> tuple:
    return (
        line.id,
        line.name,
        line.quantity,
        line.net_amount,
        line.tax_amount,
        line.line_total,
        line.tax_category_key,
        line.tax_rate,
        line.tax_country_code,
        line.tax_region_code,
        line.tax_rule_id,
        line.tax_components,
        line.product_id,
    )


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
def test_no_role_may_ask_for_it_only_the_system(charged, role):
    op = get(SOURCE)
    assert op.permission not in permissions_of_role(role)
    person = OperationContext(scope=A, actor="ana", permissions=permissions_of_role(role))
    with pytest.raises(PermissionDenied):
        op(person, op.input.model_validate({"sale_id": str(charged.id)}))
