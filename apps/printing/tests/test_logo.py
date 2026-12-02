"""The business's logo on paper (PRINTING-F24): Printing puts it at the top of every receipt, table bill and invoice the
receipt printer prints, when the business has one (BASE-F134) and «Print the logo» is on; never on a kitchen order nor
on any other paper. The key is Printing's own: what a caller sends under it is dropped. The dots were made when the logo
was uploaded, so queueing opens no image."""

import base64
import json

import pytest
from live.errors import InvalidPayload

from apps.printing import documents
from apps.printing.models import PrintJob, Settings
from apps.printing.tests.conftest import HUB_DB, RECEIPT, enqueue, run
from base.models.business_logo import BusinessLogo

pytestmark = HUB_DB

ROWS = bytes([0b1010_0000, 0xFF]) * 3
LOGO = {"width": 16, "height": 3, "data": base64.b64encode(ROWS).decode()}
INVOICE = {
    **RECEIPT,
    "vat_number": "B12345678",
    "customer_name": "Ana Ruiz",
    "customer_tax_id": "12345678Z",
    "tax_breakdown": [{"rate": 21, "base": 14.88, "tax": 3.12}],
}
PREBILL = {"items": RECEIPT["items"], "total": 18.0}
KITCHEN = {"order_number": "12", "items": [{"name": "Paella", "quantity": 2}]}
LABEL = {"product_name": "Wine", "barcode": "8410000000000", "price": 9.5}


@pytest.fixture
def logo():
    BusinessLogo.objects.create(name="0123456789abcdef.png", print_width=16, print_height=3, print_rows=ROWS)


def printed(out) -> dict:
    return PrintJob.objects.get(pk=out.job.id).document


def test_the_logo_s_documents_are_declared():
    assert documents.LOGO_DOCUMENTS == ("receipt", "prebill", "invoice")
    assert set(documents.LOGO_DOCUMENTS) <= set(documents.DOCUMENT_TYPES)
    assert (documents.LOGO_MAX_WIDTH, documents.LOGO_MAX_HEIGHT) == (384, 200)


@pytest.mark.parametrize(("document_type", "document"), [("receipt", RECEIPT), ("prebill", PREBILL), ("invoice", INVOICE)])
def test_the_receipt_the_table_bill_and_the_invoice_carry_the_business_s_logo(logo, document_type, document):
    assert printed(enqueue(document_type, document))["logo"] == LOGO


@pytest.mark.parametrize(
    ("document_type", "document"),
    [
        ("kitchen_order", KITCHEN),
        ("barcode_label", LABEL),
        ("cash_session_report", {"title": "Z"}),
        ("delivery_note", {"title": "Albarán"}),
        ("generic", {"title": "Hello"}),
    ],
)
def test_no_other_paper_carries_it(logo, document_type, document):
    assert "logo" not in printed(enqueue(document_type, document))


def test_an_a4_page_carries_no_logo(logo):
    assert "logo" not in printed(enqueue("invoice", {}, format="a4", html="<p>Invoice</p>"))


def test_without_a_logo_the_paper_has_no_logo_key():
    assert "logo" not in printed(enqueue())


def test_print_the_logo_off_leaves_it_out(logo):
    run("printing.settings.update", {"print_logo": False})

    assert "logo" not in printed(enqueue())
    assert Settings.objects.get().print_logo is False


def test_the_logo_is_printing_s_own_what_a_caller_sends_under_it_is_dropped():
    sent = {**RECEIPT, "logo": {"width": 8, "height": 1, "data": "AA=="}}

    assert "logo" not in printed(enqueue(document=sent))


def test_the_logo_takes_the_place_of_one_a_caller_sends(logo):
    sent = {**RECEIPT, "logo": {"width": 8, "height": 1, "data": "AA=="}}

    assert printed(enqueue(document=sent))["logo"] == LOGO


def test_the_cap_of_a_document_counts_its_logo():
    BusinessLogo.objects.create(name="0123456789abcdef.png", print_width=384, print_height=200, print_rows=bytes(9600))
    # A receipt just under the cap without the logo is over it with it.
    empty = len(json.dumps({**RECEIPT, "receipt_footer": ""}, ensure_ascii=False).encode())
    document = {**RECEIPT, "receipt_footer": "x" * (documents.MAX_DOCUMENT_BYTES - empty - 200)}
    assert documents.problems("receipt", document) is None

    with pytest.raises(InvalidPayload) as refused:
        enqueue(document=document)

    assert refused.value.fields == {"document": str(documents.TOO_LARGE)}
    assert not PrintJob.objects.exists()


class _NoStore:
    """A file store that fails on any use: stamping a job must not reach the business's files."""

    def __getattr__(self, name):
        raise AssertionError(f"the file store was used: {name}")


def test_stamping_many_jobs_opens_no_image_and_reads_no_file(logo, monkeypatch):
    import PIL.Image
    from django.core.files import storage

    def no_image(*args, **kwargs):
        raise AssertionError("an image was opened")

    monkeypatch.setattr(PIL.Image, "open", no_image)
    monkeypatch.setattr(storage.storages, "_storages", {"hub_files": _NoStore()})

    printed_logos = [printed(enqueue(job_key=f"job-{n}"))["logo"] for n in range(5)]

    assert printed_logos == [LOGO] * 5
