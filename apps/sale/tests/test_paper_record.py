"""VeriFactu's record of a sale's fiscal document as its paper reads it (VERIFACTU-F19). No mocks for the record:
Invoicing issues the ticket and VeriFactu seals it for the AEAT's testing environment, and nothing is sent."""

import dataclasses

import pytest
from live.errors import AppInactive, Conflict
from live.operations import registry

from apps.sale.queries.paper_record import FISCAL_RECORD, paper_record
from apps.sale.schemas.sales import SaleOut
from apps.sale.tests.conftest import HUB_DB, ctx_for, run
from apps.sale.tests.test_integration_invoice import ISSUER
from apps.verifactu.models.records import Record

pytestmark = HUB_DB


@pytest.fixture
def sale(product) -> SaleOut:
    """A coffee charged by card: its ticket is issued and sealed."""
    run("invoice.issuer.update", ISSUER)
    product("Coffee", "COF", 150, "restaurant.drink")
    lines, payments = [{"product": "COF", "quantity": "1"}], [{"method": "card"}]
    out = run("sale.sale.complete", {"idempotency_key": "paper-record-1", "lines": lines, "payments": payments})
    return run("sale.sale.get", {"sale_id": str(out.id)})


def test_it_is_the_record_verifactu_sealed_for_the_document_of_the_sale(sale):
    record = Record.objects.get(invoice_id=sale.invoice_id)
    found = paper_record(ctx_for(), sale)
    assert (found["qr_url"], found["csv"]) == (record.qr_url, record.csv)
    assert found["qr_url"].startswith("https://prewww2.aeat.es/"), "a paper would point at the AEAT's production"
    assert found["qr_svg"].startswith("data:image/svg+xml")


def test_a_sale_without_a_fiscal_document_has_none(sale):
    assert paper_record(ctx_for(), sale.model_copy(update={"invoice_id": None})) is None


def test_without_verifactu_in_the_server_it_has_none(sale, monkeypatch):
    monkeypatch.delitem(registry, FISCAL_RECORD)
    assert paper_record(ctx_for(), sale) is None


def test_with_verifactu_off_it_has_none(sale, monkeypatch):
    def off(ctx, data):
        raise AppInactive("VeriFactu is off.")

    monkeypatch.setitem(registry, FISCAL_RECORD, dataclasses.replace(registry[FISCAL_RECORD], fn=off))
    assert paper_record(ctx_for(), sale) is None


def test_a_record_that_cannot_be_read_refuses_the_paper(sale):
    seller = ctx_for()
    blind = dataclasses.replace(seller, permissions=seller.permissions - {"verifactu.view_record"})
    with pytest.raises(Conflict) as refused:
        paper_record(blind, sale)
    assert refused.value.code == "sale.record_unreadable"
