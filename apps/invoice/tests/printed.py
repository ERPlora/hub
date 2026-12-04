"""What a PDF of an invoice says when it is opened, for the tests that print one: its words, its QR, its language, its
title, its pages and its fonts, read by a PDF library and a QR reader that know nothing of how it was made."""

import base64
import ctypes
import dataclasses
from collections import Counter
from html.parser import HTMLParser

import pypdfium2
import pypdfium2.raw as pdfium
import zxingcpp
from live.errors import NotFound
from live.operations import registry

#: A4 in points, as a page of the file measures it.
A4 = (595, 842)
#: The margin of the A4 page (14 mm), in points.
MARGIN = 39.7


class _Shown(HTMLParser):
    """The text nodes of a page's body."""

    def __init__(self):
        super().__init__()
        self.texts: list[str] = []

    def handle_data(self, data):
        self.texts.append(data)


def words(text: str) -> Counter[str]:
    """The words of ``text``, however the paper spaces, breaks or capitalises them."""
    return Counter(text.casefold().split())


def words_of_page(html: str) -> Counter[str]:
    """The words the A4 page ``html`` shows."""
    page = _Shown()
    page.feed(html.partition("<body>")[2])
    return words(" ".join(page.texts))


def content(out) -> bytes:
    return base64.b64decode(out.content_base64)


def opened(out) -> pypdfium2.PdfDocument:
    return pypdfium2.PdfDocument(content(out))


def text(out) -> str:
    return "\n".join(page.get_textpage().get_text_bounded() for page in opened(out))


def sizes(out) -> list[tuple[int, int]]:
    """Each page's width and height, in points."""
    return [tuple(round(side) for side in page.get_size()) for page in opened(out)]


def title(out) -> str:
    return opened(out).get_metadata_dict()["Title"]


def language(out) -> str:
    document = opened(out)
    size = pdfium.FPDFCatalog_GetLanguage(document.raw, None, 0)
    buffer = (pdfium.FPDF_WCHAR * (size // ctypes.sizeof(pdfium.FPDF_WCHAR)))()
    pdfium.FPDFCatalog_GetLanguage(document.raw, buffer, size)
    return bytes(buffer).decode("utf-16-le").rstrip("\0")


def qr_urls(out) -> list[str]:
    """What a phone reads pointing at each QR of the file."""
    return [
        code.text for page in opened(out) for code in zxingcpp.read_barcodes(page.render(scale=3).to_pil())
    ]


def out_of_the_margins(out) -> list[tuple[float, float]]:
    """Where each of its texts begins and ends, across the page, when it goes past the page's margins."""
    ends = [
        (shown.get_bounds()[0], shown.get_bounds()[2])
        for page in opened(out)
        for shown in page.get_objects(filter=[pdfium.FPDF_PAGEOBJ_TEXT])
    ]
    return [(left, right) for left, right in ends if left < MARGIN - 1 or right > A4[0] - MARGIN + 1]


#: Where something is on the page: left, bottom, right and top, in points.
Box = tuple[float, float, float, float]


def placed(out) -> tuple[list[Box], list[Box]]:
    """Where the images of its first page are, and where everything else of it is: its texts and its drawings, but
    the sheet's own white under them all."""
    images, others = [], []
    for shown in opened(out)[0].get_objects():
        box = shown.get_bounds()
        if shown.type == pdfium.FPDF_PAGEOBJ_IMAGE:
            images.append(box)
        elif shown.type == pdfium.FPDF_PAGEOBJ_TEXT or (shown.type == pdfium.FPDF_PAGEOBJ_PATH and not _white(shown)):
            others.append(box)
    return images, others


def _white(shown) -> bool:
    channels = [ctypes.c_uint() for _ in range(4)]
    pdfium.FPDFPageObj_GetFillColor(shown.raw, *channels)
    return [channel.value for channel in channels] == [255, 255, 255, 255]


def overlap(one: Box, other: Box) -> bool:
    """Whether the two share more than an edge."""
    return min(one[2], other[2]) - max(one[0], other[0]) > 1 and min(one[3], other[3]) - max(one[1], other[1]) > 1


def fonts_not_embedded(out) -> int:
    """How many of its texts are written in a font the file does not carry with it."""
    missing = 0
    for page in opened(out):
        for shown in page.get_objects(filter=[pdfium.FPDF_PAGEOBJ_TEXT]):
            font = pdfium.FPDFTextObj_GetFont(shown.raw)
            missing += pdfium.FPDFFont_GetIsEmbedded(font) != 1
    return missing


def unreadable_records(monkeypatch) -> None:
    """From now on VeriFactu cannot read the record of any invoice: never an invoice without its QR."""

    def unreadable(ctx, data):
        raise NotFound("Not now.", code="verifactu.not_now")

    by_invoice = "verifactu.record.by_invoice"
    monkeypatch.setitem(registry, by_invoice, dataclasses.replace(registry[by_invoice], fn=unreadable))
