"""What Invoicing issues and VeriFactu seals, frozen byte for byte (INVOICE-F01, F03, F05, F07, F10, F11).

One business issues, through the real operations of every app involved: a simplified invoice (F2) of a check with
VAT-included prices, a line discount and a ticket discount, a comp, a line paid with a voucher session and a weighed
product; a full invoice (F1) typed by hand; a ticket replaced by a full invoice (F3); a partial refund of that sale (R1)
and the void of the first sale (R5). Each document's row, lines, tax breakdown, registration record XML and fingerprint
are compared with ``snapshots/issuing.json``: a single byte that moves fails the test.

The clock and the declared software version are fixed, so the snapshot does not depend on when or where it runs. The
records are sealed in VeriFactu's testing environment and never sent: any connection out of the machine fails the test.
``UPDATE_SNAPSHOT=1`` writes the snapshot again, only for a change that is meant to move what is issued.
"""

import datetime as dt
import json
import os
from pathlib import Path

import pytest
from django.apps import apps
from django.utils import timezone
from live.context import system_context

from apps.invoice.models import Invoice
from apps.invoice.tests.conftest import A, HUB_DB, deliver, run
from apps.sale.models.sales import Sale, SaleLine
from apps.verifactu.models.records import Record

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves", "stamped_on_the_stopped_clock")]

SNAPSHOT = Path(__file__).parent / "snapshots" / "issuing.json"
ZONE = "Europe/Madrid"
RECIPIENT = {
    "customer_name": "Talleres Pérez SL",
    "customer_tax_id": "B87654323",
    "customer_address": "Calle Luna 3, Madrid",
}
ROW = (
    "invoice_type",
    "series_code",
    "year",
    "sequence",
    "number",
    "issue_date",
    "operation_date",
    "due_date",
    "issued_at",
    "issuer_name",
    "issuer_tax_id",
    "issuer_address",
    "issuer_country",
    "issuer_intra_eu_operator",
    "customer_name",
    "customer_tax_id",
    "customer_address",
    "customer_country",
    "customer_id_type",
    "description",
    "notes",
    "payment_method",
    "payment_iban",
    "base_amount",
    "tax_amount",
    "total_amount",
    "withholding_rate",
    "withholding_amount",
    "currency",
    "source_type",
    "rectification_kind",
    "status",
    "paid_at",
    "language",
)
LINE = (
    "position",
    "description",
    "quantity",
    "unit_price",
    "discount_amount",
    "tax_rate",
    "surcharge_rate",
    "tax_category_key",
    "base_amount",
    "tax_amount",
    "total_amount",
)
RECORD = (
    "record_type",
    "environment",
    "issuer_nif",
    "issuer_name",
    "sequence",
    "invoice_number",
    "issue_date",
    "operation_date",
    "invoice_type",
    "rectification_kind",
    "rectified",
    "substituted",
    "description",
    "recipient_name",
    "recipient_tax_id",
    "recipient_country",
    "recipient_id_type",
    "tax_breakdown",
    "base_amount",
    "tax_amount",
    "total_amount",
    "correction",
    "previous_issuer_nif",
    "previous_number",
    "previous_issue_date",
    "previous_fingerprint",
    "generated_at",
    "fingerprint",
    "qr_url",
    "xml",
    "status",
    "transmitted_at",
)


@pytest.fixture
def stamped_on_the_stopped_clock(monkeypatch):
    """A field with ``default=timezone.now`` keeps the real function, which a stopped clock does not replace: a refund
    would be stamped with today and its rectification dated the day the test runs. Here those fields read the clock
    each time they stamp a row."""
    real = timezone.now
    for model in apps.get_models():
        for field in model._meta.concrete_fields:
            if field.default is real:
                monkeypatch.setattr(field, "_get_default", lambda: timezone.now())


def at_hour(at, hour):
    at((ZONE, dt.datetime(2026, 11, 24, hour, 0, tzinfo=dt.UTC)))


def system(name, data):
    return run(name, data, system_context(A))


def checked_with_everything(product):
    """An open check with VAT-included prices: 2 shampoos at 10 % off, 0.532 kg of prawns, a comp and a haircut paid
    with a session of Lucía's voucher, with 5 % off the whole check."""
    product("Shampoo", "SHA", 1210, "product.generic")
    product("Wax", "WAX", 605, "product.generic")
    product("Prawns", "PRW", 2400, "restaurant.food", unit="kg")
    haircut = system("service.service.create", {"name": "Haircut", "price": 2500, "tax_category_key": "service.generic"})
    lucia = system("customer.customer.create", {"name": "Lucía Pérez"})
    package = system(
        "service.package.create", {"name": "Bono 5 cortes", "max_uses": 5, "items": [{"service_id": str(haircut.id)}]}
    )
    grant = system(
        "service.grant.create", {"package_id": str(package.id), "customer_id": str(lucia.id), "amount": 10000}
    )
    order = run(
        "sale.order.open",
        {
            "lines": [
                {"product": "SHA", "quantity": "2"},
                {"product": "PRW", "quantity": "0.532"},
                {"product": "WAX", "is_gift": True, "gift_reason": "Birthday"},
            ],
            "service_lines": [{"service_id": str(haircut.id)}],
        },
    )
    by_sku = {line.sku: line for line in order.lines if not line.is_service}
    cut = next(line for line in order.lines if line.is_service)
    ref = {"order_id": str(order.id)}
    run("sale.order.set_line_discount", {**ref, "line_id": str(by_sku["SHA"].id), "discount_percent": "10"})
    run("sale.order.apply_voucher", {**ref, "line_id": str(cut.id), "grant_id": str(grant.id)})
    run("sale.order.set_discount", {**ref, "discount_percent": "5"})
    return order, lucia


def refund_one_shampoo(sale):
    stored = Sale.objects.get(pk=sale.id)
    shampoo = stored.lines.get(sku="SHA")
    run(
        "sale.sale.refund",
        {
            "sale_id": str(sale.id),
            "reason": "Broken bottle",
            "allocations": [{"payment_id": str(stored.payments.get().id), "amount": 1210}],
            "lines": [{"line_id": str(shampoo.id), "quantity": "1"}],
        },
    )
    deliver("sale.sale.refunded")


def issue_every_kind(at, product):
    at_hour(at, 9)
    order, lucia = checked_with_everything(product)
    first = run(
        "sale.sale.complete",
        {"idempotency_key": "snapshot-0001", "order_id": str(order.id), "customer_id": str(lucia.id),
         "payments": [{"method": "card"}]},
    )
    deliver("sale.sale.completed")
    at_hour(at, 10)
    run(
        "invoice.invoice.create",
        {
            **RECIPIENT,
            "lines": [
                {"description": "Consulting", "quantity": "3", "unit_price": 6000, "tax_rate": "21"},
                {"description": "Training book", "quantity": "1", "unit_price": 2000, "tax_rate": "4"},
            ],
        },
    )
    at_hour(at, 11)
    second = run(
        "sale.sale.complete",
        {"idempotency_key": "snapshot-0002", "lines": [{"product": "SHA", "quantity": "2"}, {"product": "WAX"}],
         "payments": [{"method": "card"}]},
    )
    ticket = deliver("sale.sale.completed").invoice
    at_hour(at, 12)
    run("invoice.invoice.substitute", {"number": ticket.number, **RECIPIENT})
    at_hour(at, 13)
    refund_one_shampoo(second)
    at_hour(at, 14)
    run("sale.sale.void", {"sale_id": str(first.id), "reason": "Wrong customer"})
    deliver("sale.sale.voided")
    return {first.id: "sale 1", second.id: "sale 2"}


def picked(instance, names):
    return {name: getattr(instance, name) for name in names}


def source_of(invoice, sales):
    for sale_id, label in sales.items():
        if Invoice.objects.filter(pk=invoice.pk, source_sale_id=sale_id).exists():
            refunded = Invoice.objects.filter(pk=invoice.pk, source_refund_id__isnull=False).exists()
            return f"refund of {label}" if refunded else label
    return None


def line_of(line, skus, sale_lines):
    return {
        **picked(line, LINE),
        "product": skus.get(line.product_id),
        "sale_line": sale_lines.get(line.sale_line_id),
    }


def document(invoice, sales, skus, sale_lines):
    record = Record.objects.get(invoice=invoice)
    return {
        "row": {
            **picked(invoice, ROW),
            "source": source_of(invoice, sales),
            "rectifies": invoice.rectifies.number if invoice.rectifies else None,
            "substitutes": invoice.substitutes.number if invoice.substitutes else None,
        },
        "lines": [line_of(line, skus, sale_lines) for line in invoice.lines.order_by("position")],
        "tax_breakdown": invoice.tax_breakdown,
        "record": picked(record, RECORD),
    }


def snapshot_of(sales):
    from apps.inventory.models import Product

    skus = dict(Product.objects.values_list("id", "sku"))
    sale_lines = {
        line.id: f"{sales[line.sale_id]} line {line.position}" for line in SaleLine.objects.filter(sale_id__in=sales)
    }
    documents = {
        invoice.number: document(invoice, sales, skus, sale_lines)
        for invoice in Invoice.objects.select_related("rectifies", "substitutes")
    }
    return json.dumps(documents, indent=1, sort_keys=True, ensure_ascii=False, default=str) + "\n"


def test_every_kind_of_document_is_issued_and_sealed_exactly_as_its_snapshot(at, product, settings):
    settings.APP_VERSION = "snapshot"
    sales = issue_every_kind(at, product)
    issued = snapshot_of(sales)
    assert sorted(Invoice.objects.values_list("invoice_type", flat=True)) == ["F1", "F2", "F2", "F3", "R1", "R5"]
    if os.environ.get("UPDATE_SNAPSHOT"):
        SNAPSHOT.parent.mkdir(exist_ok=True)
        SNAPSHOT.write_text(issued, encoding="utf-8")
    assert issued == SNAPSHOT.read_text(encoding="utf-8")
