"""What the database itself keeps true of the rows of a quote and of an invoice, whoever writes them: a row is an item, a
section or a note, and only an item carries money. A quote and an invoice are born without blocks and for nobody's attention."""

import pytest
from django.db import IntegrityError
from live.operations import atomic

from apps.invoice.models import InvoiceLine, QuoteLine
from apps.invoice.tests.conftest import HUB_DB
from apps.invoice.tests.manual import manual
from apps.invoice.tests.quoted import make_quote

pytestmark = HUB_DB


def refused(change) -> None:
    with pytest.raises(IntegrityError), atomic():
        change()


def test_a_quote_row_with_money_is_only_an_item():
    rows = QuoteLine.objects.filter(quote_id=make_quote().id)
    refused(lambda: rows.update(kind="section"))
    refused(lambda: rows.update(kind="note"))
    refused(lambda: rows.update(kind="title", quantity=0, unit_price=0, tax_rate=0, base_amount=0, tax_amount=0,
                                total_amount=0))
    rows.update(kind="section", quantity=0, unit_price=0, tax_rate=0, base_amount=0, tax_amount=0, total_amount=0)
    assert rows.get().kind == "section"


@pytest.mark.usefixtures("issuer")
def test_an_invoice_row_with_money_or_a_discount_is_only_an_item():
    invoice = manual()
    rows = InvoiceLine.objects.filter(invoice_id=invoice.id)
    assert rows.get().kind == "item"
    without_money = {"quantity": 0, "unit_price": 0, "tax_rate": 0, "base_amount": 0, "tax_amount": 0, "total_amount": 0}
    refused(lambda: rows.update(kind="note", discount_amount=5, **without_money))
    refused(lambda: rows.update(kind="note", surcharge_rate=1, **without_money))
    refused(lambda: rows.update(kind="note", tax_amount=1, total_amount=1, **{
        name: 0 for name in ("quantity", "unit_price", "tax_rate", "base_amount")
    }))


@pytest.mark.usefixtures("issuer")
def test_a_quote_and_an_invoice_are_born_without_blocks_or_attention():
    quote, invoice = make_quote(), manual()
    assert (quote.blocks, quote.attention) == ([], "")
    assert (invoice.blocks, invoice.attention) == ([], "")
