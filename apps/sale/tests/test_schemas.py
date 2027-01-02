"""The schemas of the sale app: what a request may say before any operation runs (the 422 by field)."""

import pkgutil
from decimal import Decimal
from importlib import import_module
from uuid import uuid7

import pytest
from ninja import Schema
from pydantic import ValidationError

from apps.sale import schemas as s
from config.openapi import OwnerNamedJsonSchema


def refused(schema, **data) -> set[str]:
    with pytest.raises(ValidationError) as error:
        schema.model_validate(data)
    return {
        ".".join(str(part) for part in item["loc"]) for item in error.value.errors()
    }


def test_every_input_field_is_described_for_the_assistant():
    for module in pkgutil.iter_modules(s.__path__):
        schemas = vars(import_module(f"{s.__name__}.{module.name}"))
        for name, schema in schemas.items():
            if isinstance(schema, type) and issubclass(schema, Schema) and schema is not Schema:
                for field_name, field in schema.model_fields.items():
                    assert field.description, f"{module.name}.{name}.{field_name}"


def test_a_page_has_at_most_100_rows():
    assert refused(s.sales.SaleListIn, limit=101) == {"limit"}
    assert refused(s.sales.SaleListIn, limit=0) == {"limit"}
    assert s.sales.SaleListIn().limit == 50


def test_a_quantity_is_positive_with_three_decimals_at_most():
    order = uuid7()
    assert s.orders.OrderAddLineIn(order_id=order, product="COF").quantity == Decimal("1")
    assert s.orders.OrderAddLineIn(
        order_id=order, product="COF", quantity="0.532"
    ).quantity == Decimal("0.532")
    assert refused(s.orders.OrderAddLineIn, order_id=order, product="COF", quantity="0") == {
        "quantity"
    }
    assert refused(
        s.orders.OrderAddLineIn, order_id=order, product="COF", quantity="0.0005"
    ) == {"quantity"}


def test_a_catalog_line_names_its_product_by_id_or_by_sku_or_name():
    order = uuid7()
    assert s.orders.OrderAddLineIn(order_id=order, product_id=uuid7()).product is None
    assert s.orders.OrderAddLineIn(order_id=order, product="Coffee").product == "Coffee"
    assert refused(s.orders.OrderAddLineIn, order_id=order) == {""}


def test_an_open_price_line_needs_its_amount_and_a_department_or_a_tax_category():
    order = uuid7()
    line = s.orders.OrderAddOpenLineIn(order_id=order, department="Fruit", unit_price=250)
    assert line.unit_price == 250 and line.quantity == Decimal("1")
    assert refused(s.orders.OrderAddOpenLineIn, order_id=order, unit_price=250) == {""}
    assert refused(
        s.orders.OrderAddOpenLineIn, order_id=order, department="Fruit", unit_price=-1
    ) == {"unit_price"}


def test_discounts_are_percentages_and_amounts_are_cents():
    order = uuid7()
    assert refused(s.orders.OrderSetDiscountIn, order_id=order, discount_percent="100.5") == {
        "discount_percent"
    }
    assert refused(
        s.orders.OrderSetDiscountIn, order_id=order, discount_percent="10", discount_amount=-1
    ) == {"discount_amount"}
    assert (
        s.orders.OrderSetDiscountIn(order_id=order, discount_percent="12.5").discount_amount
        is None
    )


def test_a_charge_needs_its_attempt_key_and_something_to_charge():
    key = "pos-2026-abc"
    assert refused(s.checkout.CompleteIn, payments=[{"method": "cash"}]) >= {"idempotency_key"}
    assert refused(s.checkout.CompleteIn, idempotency_key="short", order_id=uuid7()) == {
        "idempotency_key"
    }
    assert refused(
        s.checkout.CompleteIn, idempotency_key="bad key with spaces", order_id=uuid7()
    ) == {"idempotency_key"}
    # An open check or loose lines, never both nor neither.
    assert refused(s.checkout.CompleteIn, idempotency_key=key) == {""}
    assert refused(
        s.checkout.CompleteIn, idempotency_key=key, order_id=uuid7(), lines=[{"product": "COF"}]
    ) == {""}
    sale = s.checkout.CompleteIn(idempotency_key=key, order_id=uuid7())
    assert sale.payments == [] and sale.document_type is None and sale.line_ids == []


def test_a_payment_names_its_method_and_never_a_negative_amount():
    assert refused(s.checkout.PaymentIn) == {""}
    assert refused(s.checkout.PaymentIn, method="cash", amount=0) == {"amount"}
    assert refused(s.checkout.PaymentIn, method="cash", tendered=-1) == {"tendered"}
    assert s.checkout.PaymentIn(method_id=uuid7(), amount=100).tendered is None


def test_a_payment_carries_what_another_app_adds_to_it_with_its_name():
    leg = s.checkout.PaymentIn(method="cash", amount=4500, extra=500, extra_label="Tip")
    assert (leg.amount, leg.extra, leg.extra_label) == (4500, 500, "Tip")
    assert (s.checkout.PaymentIn(method="card").extra, s.checkout.PaymentIn(method="card").extra_label) == (0, "")
    assert refused(s.checkout.PaymentIn, method="cash", extra=-1, extra_label="Tip") == {"extra"}
    # What is added says what it is: the receipt and the notice name it.
    assert refused(s.checkout.PaymentIn, method="cash", extra=500) == {"extra_label"}
    assert refused(s.checkout.PaymentIn, method="cash", extra=500, extra_label="   ") == {"extra_label"}
    # Nothing added names nothing.
    assert s.checkout.PaymentIn(method="cash", extra_label="Tip").extra_label == ""


def test_the_customer_of_an_invoice_says_its_country_and_document_type():
    key = "pos-2026-abc"
    sale = s.checkout.CompleteIn(
        idempotency_key=key,
        order_id=uuid7(),
        customer_country="fr",
        customer_id_type="02",
    )
    assert sale.customer_country == "FR"
    assert refused(
        s.checkout.CompleteIn, idempotency_key=key, order_id=uuid7(), customer_country="FRA"
    ) == {"customer_country"}
    # The same ISO 3166-1 list Invoicing reads (apps.customer.tax_ids): two letters are not enough.
    for alias in ("UK", "EL", "XX"):
        assert refused(
            s.checkout.CompleteIn, idempotency_key=key, order_id=uuid7(), customer_country=alias
        ) == {"customer_country"}, alias
    assert s.checkout.CompleteIn(
        idempotency_key=key, order_id=uuid7(), customer_country=" gb "
    ).customer_country == "GB"
    assert refused(
        s.checkout.CompleteIn, idempotency_key=key, order_id=uuid7(), customer_id_type="09"
    ) == {"customer_id_type"}


def test_a_void_and_a_refund_need_their_reason():
    assert refused(s.sales.VoidIn, sale_id=uuid7(), reason="   ") == {"reason"}
    assert s.sales.VoidIn(sale="20261014-0001", reason=" wrong ").reason == "wrong"
    refund = {
        "sale_id": uuid7(),
        "reason": "broken",
        "allocations": [{"payment_id": uuid7(), "amount": 100}],
    }
    assert s.refunds.RefundIn.model_validate(refund).lines == []
    assert refused(s.refunds.RefundIn, **(refund | {"reason": ""})) == {"reason"}
    # Only the session of a voucher may come back, without money (SALE-F32): the operation decides.
    assert s.refunds.RefundIn.model_validate(refund | {"allocations": []}).allocations == []
    assert refused(
        s.refunds.RefundIn, **(refund | {"lines": [{"line_id": uuid7(), "quantity": "0"}]})
    ) == {"lines.0.quantity"}


def test_a_department_and_a_quick_note_have_their_lengths():
    assert refused(s.settings.DepartmentIn, name="", tax_category_key="product.generic") == {
        "name"
    }
    assert refused(
        s.settings.DepartmentIn, name="x" * 61, tax_category_key="product.generic"
    ) == {"name"}
    assert refused(s.settings.QuickNoteIn, text="x" * 81) == {"text"}
    assert s.settings.QuickNoteIn(text="  no salt  ").text == "no salt"


def test_settings_are_patched_field_by_field():
    patch = s.settings.SettingsPatchIn(require_customer=True)
    assert patch.model_dump(exclude_unset=True) == {"require_customer": True}
    assert refused(s.settings.SettingsPatchIn, max_discount_percent=101) == {
        "max_discount_percent"
    }
    assert refused(s.settings.SettingsPatchIn, default_document_type="receipt") == {
        "default_document_type"
    }
    assert refused(s.settings.SettingsPatchIn, unknown=True) == {"unknown"}


def test_a_new_payment_method_is_cash_unless_it_says_otherwise():
    assert s.settings.PaymentMethodIn(name="Bizum").type == "cash"
    assert s.settings.PaymentMethodIn(name="Bizum", type="other").type == "other"
    assert refused(s.settings.PaymentMethodIn, name="Bizum", type="crypto") == {"type"}


def test_a_service_line_names_its_service_and_may_carry_the_amount_typed():
    order = uuid7()
    line = s.orders.OrderAddServiceLineIn(order_id=order, service="Haircut")
    assert (line.quantity, line.unit_price, line.service_id) == (Decimal("1"), None, None)
    assert s.orders.OrderAddServiceLineIn(order_id=order, service_id=uuid7(), unit_price=6500).unit_price == 6500
    assert refused(s.orders.OrderAddServiceLineIn, order_id=order) == {""}
    assert refused(s.orders.OrderAddServiceLineIn, order_id=order, service="Cut", unit_price=-1) == {"unit_price"}
    opened = s.orders.OrderOpenIn(service_lines=[{"service": "Cut"}])
    assert opened.service_lines[0].service == "Cut"
    charged = s.checkout.CompleteIn(idempotency_key="pos-2026-abc", service_lines=[{"service": "Cut"}])
    assert charged.order_id is None and len(charged.service_lines) == 1


def test_a_voucher_names_the_line_it_pays_and_the_voucher_sold():
    order, line, grant = uuid7(), uuid7(), uuid7()
    assert s.orders.OrderApplyVoucherIn(order_id=order, line_id=line, grant_id=grant).grant_id == grant
    assert refused(s.orders.OrderApplyVoucherIn, order_id=order, line_id=line) == {"grant_id"}
    assert s.orders.OrderLineRefIn(order_id=order, line_id=line).line_id == line


def test_a_menu_line_says_whether_it_is_eaten_in_or_taken_away():
    field = s.orders.ComboLineOut.model_json_schema(schema_generator=OwnerNamedJsonSchema)["properties"]["supply_kind"]
    assert field["enum"] == ["service", "goods"]
