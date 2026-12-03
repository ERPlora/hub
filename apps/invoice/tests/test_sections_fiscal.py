"""Sections, notes, free blocks and «for the attention of» are only the document's own text: a manual invoice issued with them is,
for the tax agency, the very invoice issued without them (INVOICE-F38). Its header, its tax breakdown, the operation's
description, the registration record's XML and its fingerprint are the same.

The records are sealed in VeriFactu's testing environment and never sent: any connection out of the machine fails the
test, and so does a record meant for production.
"""

import datetime as dt

import pytest
from django.db import transaction
from live.operations import atomic

from apps.invoice.models import Invoice
from apps.invoice.tests.conftest import HUB_DB, run
from apps.verifactu.models import Record
from base.tenancy.context import current_alias

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]

RECIPIENT = {
    "customer_name": "Talleres Pérez SL",
    "customer_tax_id": "B87654323",
    "customer_address": "Calle Luna 3, Madrid",
}
CONSULTING = {"description": "Consulting", "quantity": "3", "unit_price": 6000, "tax_rate": "21"}
BOOK = {"description": "Training book", "quantity": "1", "unit_price": 2000, "tax_rate": "4"}
SUPPORT = {"description": "Support", "quantity": "2", "unit_price": 4500, "tax_rate": "21"}
ITEMS = [CONSULTING, SUPPORT, BOOK]
SECTIONED = [
    {"kind": "section", "description": "Migration of the shop"},
    CONSULTING,
    {"kind": "note", "description": "Billed by the hour, in the customer's office."},
    SUPPORT,
    {"kind": "section", "description": "Materials"},
    BOOK,
    {"kind": "note", "description": "Delivered with the last session."},
]
LAYOUT = {
    "attention": "Technical director",
    "blocks": [
        {"kind": "text", "title": "Scope", "body": "Moving the shop to the new platform.\n- Products\n- Customers"},
        {"kind": "lines"},
        {"kind": "annex", "title": "Annex I", "body": "Detailed plan of the sessions."},
    ],
}
HEADER = (
    "invoice_type",
    "number",
    "issue_date",
    "issued_at",
    "description",
    "base_amount",
    "tax_amount",
    "total_amount",
    "tax_breakdown",
)
RECORD = (
    "environment",
    "invoice_number",
    "description",
    "tax_breakdown",
    "base_amount",
    "tax_amount",
    "total_amount",
    "previous_fingerprint",
    "generated_at",
    "fingerprint",
    "qr_url",
    "xml",
)


def picked(instance, names):
    return {name: getattr(instance, name) for name in names}


def issued(lines, **layout) -> dict:
    """What the invoice of ``lines`` is for the tax agency, issued and then undone: the next one takes the same number
    and links to the same previous record."""
    with atomic():
        answer = run("invoice.invoice.create", {**RECIPIENT, **layout, "lines": lines})
        invoice = Invoice.objects.get(pk=answer.id)
        seen = {
            "header": picked(invoice, HEADER),
            "record": picked(Record.objects.get(invoice=invoice), RECORD),
            "items": list(invoice.lines.filter(kind="item").values_list("description", "base_amount", "tax_amount")),
        }
        transaction.set_rollback(True, using=current_alias())
    return seen


def test_sections_notes_blocks_and_attention_leave_the_breakdown_the_record_and_its_fingerprint_as_they_were(
    at, settings
):
    settings.APP_VERSION = "fixed"
    at(("Europe/Madrid", dt.datetime(2026, 11, 24, 10, 0, tzinfo=dt.UTC)))

    flat = issued(ITEMS)
    sectioned = issued(SECTIONED, **LAYOUT)

    assert sectioned == flat
    assert flat["header"]["description"] == "Consulting, Support, Training book"
    assert flat["record"]["environment"] == "testing"
    assert flat["record"]["qr_url"].startswith("https://prewww2.aeat.es/")
