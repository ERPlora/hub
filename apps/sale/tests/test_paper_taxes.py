"""The tax the printed paper names (PRINTING-F07, F08, F09; SALE-F21, F29; TAX-F11): every row of the breakdown
reads as on the screen's paper (``frontend/lib/breakdown.ts``), named by the tax its rule applied, and so does the
single tax line of a bill, of a full invoice and of a ticket on an app that does not print the rows yet. The app
writes ``label`` and ``tax_label`` as they come and «IVA» when they are missing.
"""

import pytest
from django.utils import translation

from apps.printing import documents
from apps.printing.models import PrintJob
from apps.sale import paper
from apps.sale.tests.conftest import HUB_DB, ctx_for, run
from apps.sale.tests.test_integration_invoice import ISSUER
from apps.sale.tests.test_integration_tax import regional_rule
from apps.sale.tests.test_paper import LETTERHEAD, charged
from apps.tax.models import TaxRule

pytestmark = HUB_DB

TERRITORIES = [
    (None, "", "", "IVA 21 %", "IVA"),
    ("ES-CN", "7", "igic", "IGIC 7 %", "IGIC"),
    ("ES-CE", "0.5", "ipsi", "IPSI 0,5 %", "IPSI"),
    ("ES-ML", "4", "ipsi", "IPSI 4 %", "IPSI"),
]


@pytest.fixture
def mug(product):
    product("Mug", "MUG", 535, "product.generic")
    return [{"product": "MUG", "quantity": "1"}]


def printed_taxes(document: dict) -> tuple[list[str], str]:
    return [row["label"] for row in document["tax_breakdown"]], document["tax_label"]


def receipt_of(sale, language: str = "es") -> dict:
    with translation.override(language):
        kind, document = paper.receipt(sale, letterhead=LETTERHEAD, footer="", duplicate=False)
    assert documents.problems(kind, document) is None
    return document


@pytest.mark.parametrize(("region", "rate", "tax_type", "row", "name"), TERRITORIES)
def test_the_ticket_its_duplicate_and_the_bill_name_the_tax_of_the_territory(mug, region, rate, tax_type, row, name):
    if region:
        regional_rule(region, rate, tax_type)
        run("tax.settings.update", {"region_code": region})
    run("invoice.issuer.update", ISSUER)
    run("printing.printer.create", {"name": "Till", "kind": "network", "address": "192.168.1.50", "usage": "receipt"})
    spanish = ctx_for(language="es")
    payments = [{"method": "card"}]
    sale = run("sale.sale.complete", {"idempotency_key": "paper-tax-1", "lines": mug, "payments": payments}, spanish)
    run("sale.sale.print", {"sale_id": str(sale.id)}, spanish)
    order = run("sale.order.open", {"lines": mug, "label": "Table 4"}, spanish)
    run("sale.order.print_bill", {"order_id": str(order.id)}, spanish)

    original, copy, bill = (job.document for job in PrintJob.objects.order_by("created_at", "id"))
    assert (original["duplicate"], copy["duplicate"]) == (False, True)
    assert printed_taxes(original) == printed_taxes(copy) == ([row], name)
    assert bill["tax_label"] == name


def test_a_full_invoice_names_the_tax_of_the_territory(mug):
    regional_rule("ES-CN", "7", "igic")
    run("tax.settings.update", {"region_code": "ES-CN"})
    customer = {"customer_name": "Salón Ana SL", "customer_tax_id": "B76543214", "customer_address": "Calle Real 2"}
    document = receipt_of(charged(lines=mug, document_type="invoice", **customer))
    assert printed_taxes(document) == (["IGIC 7 %"], "IGIC")


def test_a_paper_in_english_names_the_tax_in_english(mug):
    assert printed_taxes(receipt_of(charged(lines=mug), "en")) == (["VAT 21%"], "VAT")


def test_a_surcharge_is_a_row_of_its_own_and_two_taxes_are_plain_taxes(mug):
    root = TaxRule.objects.get(country_code="ES", category__key="product.generic", parent__isnull=True)
    surcharge = {"country_code": "ES", "tax_category_key": "product.generic", "rate_pct": "5.2", "tax_type": "surcharge"}
    run("tax.rule.create", {**surcharge, "parent_id": str(root.id)})
    assert printed_taxes(receipt_of(charged(lines=mug))) == (["IVA 21 %", "RE 5,2 %"], "Impuestos")


def test_an_exempt_row_says_its_cause_beside_the_taxed_one(mug, product):
    product("Physio", "PHY", 4000, "service.health")
    lines = [*mug, {"product": "PHY", "quantity": "1"}]
    sale = charged(lines=lines, payments=[{"method": "card"}])
    assert printed_taxes(receipt_of(sale)) == (["IVA 21 %", "Exento (E1)"], "IVA")


@pytest.mark.parametrize(
    ("key", "row"),
    [
        ({"qualification": "exempt", "exempt_reason": ""}, "Exento"),
        ({"qualification": "not_subject"}, "No sujeto"),
        ({"qualification": "not_subject_location"}, "No sujeto"),
        ({"qualification": "subject_reverse"}, "IVA 21 % · ISP"),
        ({"label": "Tasa turística"}, "Tasa turística 21 %"),
        ({"label": "sales_tax"}, "Impuesto sobre las ventas 21 %"),
    ],
)
def test_the_other_rows_read_as_on_the_screen(mug, key, row):
    sale = charged(lines=mug)
    sale.breakdown = [sale.breakdown[0].model_copy(update=key)]
    labels, _name = printed_taxes(receipt_of(sale))
    assert labels == [row]
