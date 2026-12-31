"""A sale's receipt as a PDF, the file the receipt's window shares or sends: the same paper the receipt printer prints,
with every datum of it (the business, the lines, the taxes, the payment, the footer, the code to ask for the full
invoice and VeriFactu's QR), on a strip of paper as wide as the printer's. Read by a PDF library and a QR reader that
know nothing of how it was made. Whoever may reprint the receipt may have its PDF, and nobody else; a sale of another
business, or one the person does not see, does not exist here."""

import dataclasses
import json
from decimal import Decimal
from types import SimpleNamespace

import pypdfium2.raw as pdfium
import pytest
import zxingcpp
from django.utils import translation
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import get

from apps.invoice.tests.printed import opened, qr_urls, sizes, text, words
from apps.printing.models import PrintJob
from apps.sale.tests.conftest import HUB_DB, B, ctx_for, run
from apps.sale.tests.test_integration_invoice import ISSUER
from base.business import money_text
from base.tenancy.context import use_hub
from base.tests.test_assistant_yes_for_its_card import turn_as
from base.tests.test_services_assistant import call

pytestmark = HUB_DB

#: 80 mm, the receipt printer's paper, in points.
PAPER_WIDTH = 227
SCALE = 4
MM_PER_POINT = 25.4 / 72


@pytest.fixture
def bar(product):
    product("Coffee", "COF", 150, "restaurant.drink")
    run("invoice.issuer.update", ISSUER)
    run("sale.settings.update", {"receipt_header": "Bar Ana\nCalle Mayor 1", "receipt_footer": "Thank you!"})
    run("printing.printer.create", {"name": "Till", "kind": "network", "address": "192.168.1.50", "usage": "receipt"})


def charge(key="sale-pdf-1", ctx=None, **more):
    return run(
        "sale.sale.complete",
        {"idempotency_key": key, "lines": [{"product": "COF", "quantity": "2"}], "payments": [{"method": "cash", "tendered": 500}], **more},
        ctx,
    )


def pdf(sale, ctx=None, **more):
    return run("sale.sale.pdf", {"sale_id": str(sale.id), **more}, ctx)


def printed_paper() -> dict:
    """What the receipt printer got at checkout."""
    (job,) = PrintJob.objects.all()
    return job.document


def _money(amount: float) -> str:
    return money_text(Decimal(str(amount)).scaleb(2), "EUR")


def said_on_paper(paper: dict) -> list[str]:
    """Every text and figure the printed paper carries."""
    texts = [paper[key] for key in ("business_name", "vat_number", "receipt_id", "date", "payment_method") if paper.get(key)]
    texts += paper["business_address"].split("\n") + paper["receipt_footer"].split("\n")
    texts += [paper[key] for key in ("cashier", "customer_name", "customer_tax_id", "customer_address") if paper.get(key)]
    texts += [paper[key] for key in ("qr_heading", "qr_legend", "claim_locator") if paper.get(key)]
    texts += [item["name"] for item in paper["items"]]
    texts += [_money(paper[key]) for key in ("subtotal", "total", "paid", "change") if paper[key]]
    texts += [_money(item["total"]) for item in paper["items"]]
    texts += [row["label"] for row in paper["tax_breakdown"]] + [_money(row["tax"]) for row in paper["tax_breakdown"]]
    return texts


def missing(texts: list[str], out) -> list[str]:
    """The texts of ``texts`` some word of which the PDF does not say."""
    shown = words(text(out))
    return [said for said in texts if words(said) - shown]


def test_the_pdf_says_everything_the_printed_receipt_says(bar):
    sale = charge()
    paper = printed_paper()
    out = pdf(sale, duplicate=False)
    assert said_on_paper(paper) and missing(said_on_paper(paper), out) == []
    # The address to ask for the full invoice, which may break anywhere to fit the paper.
    assert "".join(paper["claim_qr_data"].split()) in "".join(text(out).split())
    assert "ask for your full invoice:" in " ".join(text(out).casefold().split())
    assert (out.content_type, out.filename) == ("application/pdf", f"{paper['receipt_id']}.pdf")


def test_its_fiscal_qr_is_the_one_verifactu_gave_the_sale_the_size_the_aeat_asks(bar):
    sale = charge()
    out = pdf(sale)
    assert qr_urls(out) == [printed_paper()["qr_data"]]
    page = opened(out)[0]
    (code,) = zxingcpp.read_barcodes(page.render(scale=SCALE).to_pil())
    width = (code.position.top_right.x - code.position.top_left.x) / SCALE * MM_PER_POINT
    assert 30 <= width <= 40


def test_it_is_a_strip_of_the_receipt_printer_s_paper(bar):
    assert {width for width, _ in sizes(pdf(charge()))} == {PAPER_WIDTH}


def test_the_strip_is_cut_under_its_last_line_as_the_printer_cuts_its_paper(bar):
    page = opened(pdf(charge()))[0]
    bottom = page.get_mediabox()[1]
    lowest = min(shown.get_bounds()[1] for shown in page.get_objects(filter=[pdfium.FPDF_PAGEOBJ_TEXT, pdfium.FPDF_PAGEOBJ_IMAGE]))
    assert 0 <= (lowest - bottom) * MM_PER_POINT <= 6


def test_a_copy_says_so_and_the_original_does_not(bar):
    sale = charge()
    assert "duplicate" in words(text(pdf(sale)))
    assert "duplicate" not in words(text(pdf(sale, duplicate=False)))


def test_a_full_invoice_names_both_parties_and_each_rate(bar):
    sale = charge(
        "sale-pdf-invoice",
        document_type="invoice",
        customer_name="Javier Gomez Ruiz",
        customer_tax_id="76543210S",
        customer_address="Calle Real 2",
    )
    paper = printed_paper()
    out = pdf(sale, duplicate=False)
    assert missing(said_on_paper(paper), out) == []
    assert {"invoice", "76543210s", "real"} <= set(words(text(out)))


def test_it_is_written_in_the_language_of_who_asks(bar):
    out = pdf(charge(), ctx_for(language="es"))
    assert {"duplicado", "tique:", "cambio"} <= set(words(text(out)))
    paper = printed_paper()
    with translation.override("es"):
        amounts = [_money(paper[key]) for key in ("subtotal", "total", "paid", "change")]
        amounts += [_money(row["tax"]) for row in paper["tax_breakdown"]]
    assert missing(amounts, out) == []


def test_in_english_it_is_a_receipt_as_on_screen_never_a_ticket(bar):
    said = words(text(pdf(charge(), ctx_for(language="en"))))
    assert "receipt:" in said
    assert "ticket:" not in said


def test_a_ticket_whose_fiscal_document_is_pending_has_no_pdf(product):
    """No issuer yet: the ticket is pending, and its paper never poses as issued."""
    product("Coffee", "COF", 150, "restaurant.drink")
    sale = charge()
    with pytest.raises(Conflict) as refused:
        pdf(sale)
    assert refused.value.code == "sale.document_pending"


def test_a_ticket_whose_record_cannot_be_read_has_no_pdf_never_one_without_its_qr(bar):
    seller = ctx_for()
    blind = dataclasses.replace(seller, permissions=seller.permissions - {"verifactu.view_record"})
    sale = charge(ctx=blind)
    with pytest.raises(Conflict) as refused:
        pdf(sale, blind)
    assert refused.value.code == "sale.record_unreadable"


def test_it_asks_the_permission_reprinting_asks():
    assert get("sale.sale.pdf").permission == get("sale.sale.print").permission == "sale.view_sale"


def test_who_may_not_see_sales_does_not_get_it(bar):
    sale = charge()
    seller = ctx_for()
    with pytest.raises(PermissionDenied):
        pdf(sale, dataclasses.replace(seller, permissions=seller.permissions - {"sale.view_sale"}))


def test_an_employee_does_not_get_the_receipt_of_someone_else_s_sale(bar, make_user):
    sale = charge()
    with pytest.raises(NotFound) as gone:
        pdf(sale, ctx_for("hub_employee", actor=make_user("ana", role="hub_employee")))
    assert gone.value.code == "sale.sale_not_found"


def test_a_sale_of_another_business_does_not_exist_in_this_one(bar, hub_b):
    sale = charge()
    with use_hub(hub_b), pytest.raises(NotFound):
        pdf(sale, ctx_for(scope=B))
    assert pdf(sale).filename.endswith(".pdf")


def test_the_assistant_hands_the_person_the_pdf_and_the_model_hears_only_its_name(bar):
    sale = charge()
    plan = turn_as(ctx_for(language="es"), call("sale.sale.pdf", {"sale": sale.number}))
    [ran] = plan["executed"]
    assert (ran["name"], ran["outcome"], ran["file"]["content_type"]) == ("sale.sale.pdf", "ok", "application/pdf")
    assert ran["file"]["filename"].endswith(".pdf")
    assert "Coffee" in text(SimpleNamespace(content_base64=ran["file"]["content"]))
    assert ran["file"]["content"] not in json.dumps(plan["append"]) + json.dumps(plan["messages"])


def _lines(out) -> list[str]:
    return [line.strip() for line in text(out).splitlines() if line.strip()]


def test_its_only_footer_is_the_one_the_business_writes_as_on_the_receipt_on_screen(bar):
    """The receipt on screen ends with the footer the business writes in Sales' settings and nothing of its own; the
    PDF of the same sale too: with that footer, it ends with its lines; without one, it ends just above where they
    would go, with no thanks of the Hub under them."""
    sale = charge()
    run("sale.settings.update", {"receipt_footer": "Hope to see you soon\nBar Ana"})
    with_footer = _lines(pdf(sale, duplicate=False))
    run("sale.settings.update", {"receipt_footer": ""})
    without_footer = _lines(pdf(sale, duplicate=False))

    assert with_footer == [*without_footer, "Hope to see you soon", "Bar Ana"]
    assert "Thank you for your purchase" not in without_footer


def test_a_line_s_note_keeps_the_lines_it_was_written_in_as_the_printer_s_paper_does(bar):
    sale = charge(lines=[{"product": "COF", "quantity": "1", "notes": "Oat milk\nVery hot"}])

    printed = _lines(pdf(sale))

    assert printed.index("Very hot") == printed.index("Oat milk") + 1
