"""The VeriFactu QR of the A4 invoice the server prints (to a system printer, the downloaded PDF and the fiscal archive)
measures between 30 and 40 mm a side, as the AEAT asks (Orden HAC/1177/2024, art. 21.1). Measured on the real PDF,
from black dot to black dot, by a QR reader that knows nothing of how it was drawn: the white margin the image carries
around the code does not count."""

import pypdfium2
import pytest
import zxingcpp
from django.utils import translation

from apps.invoice.models import Invoice
from apps.invoice.queries.documents import render_document
from apps.invoice.tests.conftest import HUB_DB
from apps.invoice.tests.manual import manual
from apps.verifactu import chain
from base import pdf

pytestmark = HUB_DB

#: Pixels per point the page is drawn at for the reader: a pixel is 0.09 mm.
SCALE = 4
MM_PER_POINT = 25.4 / 72
#: A short number, the default series' and one of 60 characters: the longer the address, the more modules the QR has.
NUMBERS = ["F1", "FACT-2026-000003", "N" * 60]


def printed_qrs(html: str) -> dict[str, tuple[float, float]]:
    """Each QR a phone reads on the printed page, by what it says: its width and height in millimetres."""
    page = pypdfium2.PdfDocument(pdf.render_pdf(html))[0]
    sides = {}
    for code in zxingcpp.read_barcodes(page.render(scale=SCALE).to_pil()):
        corners = code.position
        width = corners.top_right.x - corners.top_left.x
        height = corners.bottom_left.y - corners.top_left.y
        sides[code.text] = (width / SCALE * MM_PER_POINT, height / SCALE * MM_PER_POINT)
    return sides


@pytest.mark.parametrize("environment", [chain.PRODUCTION, chain.TESTING])
@pytest.mark.parametrize("number", NUMBERS)
def test_the_printed_qr_measures_between_30_and_40_mm_a_side_without_its_white_margin(issuer, environment, number):
    invoice = Invoice.objects.get(pk=manual().id)
    url = chain.qr_url(
        issuer_nif=invoice.issuer_tax_id,
        number=number,
        issue_date=invoice.issue_date,
        total_amount=invoice.total_amount,
        environment=environment,
    )
    with translation.override("es"):
        html = render_document(invoice, qr={"url": url, "svg": chain.qr_svg_data_uri(url)})

    qrs = printed_qrs(html)

    assert list(qrs) == [url]
    width, height = qrs[url]
    assert 30 <= width <= 40
    assert 30 <= height <= 40
