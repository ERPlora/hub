"""A sale's receipt is one document whatever paper it goes on: the receipt printer gets the very one the PDF lays out,
with VeriFactu's record beside it; a ticket whose fiscal document is pending has none."""

import pytest
from django.utils import translation
from live.errors import Conflict

from apps.printing.models import PrintJob
from apps.sale.models.sales import Sale
from apps.sale.queries.receipt_paper import receipt_paper
from apps.sale.queries.sales import sale_detail
from apps.sale.schemas.sales import SaleOut
from apps.sale.tests.conftest import HUB_DB, ctx_for, run
from apps.sale.tests.test_integration_invoice import ISSUER

pytestmark = HUB_DB


@pytest.fixture
def coffee(product):
    product("Coffee", "COF", 150, "restaurant.drink")


def charge():
    out = run(
        "sale.sale.complete",
        {"idempotency_key": "sale-paper-1", "lines": [{"product": "COF", "quantity": "2"}], "payments": [{"method": "card"}]},
    )
    with translation.override("en"):
        return SaleOut.model_validate(sale_detail(Sale.objects.get(pk=out.id)))


def test_the_receipt_printer_gets_the_very_document_with_the_record_whose_qr_opens_it(coffee):
    run("invoice.issuer.update", ISSUER)
    run("printing.printer.create", {"name": "Till", "kind": "network", "address": "192.168.1.50", "usage": "receipt"})
    detail = charge()
    (job,) = PrintJob.objects.all()

    kind, document, record = receipt_paper(ctx_for(), detail, duplicate=False)

    # Printing adds to what it queues how the device writes it (its language, decimals and currency symbol).
    assert (kind, document) == (job.document_type, {key: job.document[key] for key in document})
    assert document["qr_data"] == record["qr_url"] and record["qr_svg"].startswith("data:image/svg+xml")


def test_a_ticket_whose_fiscal_document_is_pending_has_no_paper(coffee):
    detail = charge()
    with pytest.raises(Conflict) as refused:
        receipt_paper(ctx_for(), detail, duplicate=True)
    assert refused.value.code == "sale.document_pending"
