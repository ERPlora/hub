"""An expense's document: what kind of file it is by its bytes, where it is kept, the name it shows in Files and the part
of a turn that sends it to be read (a PDF whole, a photo made smaller), or why it is not sent."""

import base64
import datetime as dt
import io

import pytest
from PIL import Image

from apps.expense import documents
from apps.expense.tests.conftest import HUB_DB, PDF, PNG, A, keep_file

pytestmark = pytest.mark.usefixtures("hub_files")


def jpeg(width: int = 3000, height: int = 4000) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (width, height), "white").save(buffer, "JPEG")
    return buffer.getvalue()


@pytest.mark.parametrize(
    ("raw", "name", "kind"),
    [
        (PDF, "bill.dat", ("application/pdf", "pdf")),
        (PNG, "photo", ("image/png", "png")),
        (jpeg(10, 10), "IMG_1.HEIC", ("image/jpeg", "jpg")),
        (b"PK\x03\x04 a word file", "bill.docx", ("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "docx")),
        (b"no idea", "bill", ("application/octet-stream", "bin")),
    ],
    ids=["pdf", "png", "jpeg", "word", "unknown"],
)
def test_a_file_is_known_by_its_bytes_before_its_name(raw, name, kind):
    assert documents.sniff(raw, name) == kind


@HUB_DB
def test_a_document_is_read_from_the_expenses_folder_of_its_business():
    keep_file("expense/1.pdf", PDF)
    assert documents.read(A, "expense/1.pdf") == PDF
    with pytest.raises(FileNotFoundError):
        documents.read(A, "expense/2.pdf")


@pytest.mark.parametrize(
    ("data", "shown"),
    [
        ({"issue_date": dt.date(2026, 3, 14), "supplier_name": "Iberdrola", "number": "F/2026/12"}, "2026-03-14 Iberdrola F-2026-12.pdf"),
        ({"issue_date": dt.date(2026, 3, 14), "supplier_name": "Bar Pepe", "number": ""}, "2026-03-14 Bar Pepe.pdf"),
        (
            {"issue_date": dt.date(2026, 12, 6), "supplier_name": "Hornos San Vicente, S.L.", "number": ""},
            "2026-12-06 Hornos San Vicente, S.L.pdf",
        ),
        (
            {"issue_date": dt.date(2026, 12, 6), "supplier_name": "Hornos San Vicente, S.L.", "number": "A-7"},
            "2026-12-06 Hornos San Vicente, S.L. A-7.pdf",
        ),
        ({"issue_date": dt.date(2026, 12, 6), "supplier_name": "Bar Pepe", "number": "7."}, "2026-12-06 Bar Pepe 7.pdf"),
        ({"issue_date": None, "supplier_name": "...", "number": ""}, "bill.pdf"),
        ({"issue_date": None, "supplier_name": "", "number": ""}, "bill.pdf"),
    ],
)
def test_the_name_in_files_is_the_date_the_supplier_and_the_number(data, shown):
    assert documents.shown_name(**data, file_name="bill.pdf", extension="pdf") == shown


def test_a_pdf_goes_whole_to_be_read():
    part = documents.attachment(PDF, "application/pdf", "bill.pdf")
    assert part == {
        "type": "input_file",
        "filename": "bill.pdf",
        "mime_type": "application/pdf",
        "data": base64.b64encode(PDF).decode(),
    }


def test_a_photo_goes_smaller_as_a_webp():
    part = documents.attachment(jpeg(), "image/jpeg", "photo.jpg")
    assert part["type"] == "image_url"
    url = part["image_url"]["url"]
    assert url.startswith("data:image/webp;base64,")
    with Image.open(io.BytesIO(base64.b64decode(url.split(",", 1)[1]))) as sent:
        assert max(sent.size) == documents.READ_SIDE


@pytest.mark.parametrize(
    ("raw", "content_type", "failure"),
    [
        (b"PK\x03\x04", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "unsupported"),
        (b"%PDF-1.4 cut short", "application/pdf", "unreadable"),
        (b"not an image", "image/jpeg", "unreadable"),
    ],
    ids=["word", "broken-pdf", "broken-image"],
)
def test_what_cannot_be_read_is_never_sent(raw, content_type, failure):
    with pytest.raises(documents.NotRead) as not_read:
        documents.attachment(raw, content_type, "bill")
    assert not_read.value.failure == failure


def test_a_pdf_past_what_the_assistant_takes_is_not_sent(monkeypatch):
    monkeypatch.setattr(documents, "MAX_READ_BYTES", len(PDF) - 1)
    with pytest.raises(documents.NotRead) as not_read:
        documents.attachment(PDF, "application/pdf", "bill.pdf")
    assert not_read.value.failure == "too_large"
