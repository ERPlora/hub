"""Reading a document with the assistant: the part of a turn that sends it (a PDF whole, a photo made smaller), the
message it goes in, why it is not sent, and the reason each refusal of the gateway leaves for the person to read."""

import base64
import io

import pypdfium2 as pdfium
import pytest
from PIL import Image

from base.assistant import reading


def blank_pdf() -> bytes:
    document = pdfium.PdfDocument.new()
    document.new_page(595, 842)
    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()


def jpeg(width: int = 3000, height: int = 4000) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (width, height), "white").save(buffer, "JPEG")
    return buffer.getvalue()


PDF = blank_pdf()


def test_a_pdf_goes_whole_to_be_read():
    part = reading.attachment(PDF, "application/pdf", "bill.pdf")
    assert part == {
        "type": "input_file",
        "filename": "bill.pdf",
        "mime_type": "application/pdf",
        "data": base64.b64encode(PDF).decode(),
    }


def test_a_photo_goes_smaller_as_a_webp():
    part = reading.attachment(jpeg(), "image/jpeg", "photo.jpg")
    assert part["type"] == "image_url"
    url = part["image_url"]["url"]
    assert url.startswith("data:image/webp;base64,")
    with Image.open(io.BytesIO(base64.b64decode(url.split(",", 1)[1]))) as sent:
        assert max(sent.size) == reading.READ_SIDE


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
    with pytest.raises(reading.NotRead) as not_read:
        reading.attachment(raw, content_type, "bill")
    assert not_read.value.failure == failure


def test_a_pdf_past_what_the_assistant_takes_is_not_sent(monkeypatch):
    monkeypatch.setattr(reading, "MAX_READ_BYTES", len(PDF) - 1)
    with pytest.raises(reading.NotRead) as not_read:
        reading.attachment(PDF, "application/pdf", "bill.pdf")
    assert not_read.value.failure == "too_large"


def test_the_document_goes_with_its_name_beside_it():
    part = {"type": "input_file", "filename": "march.pdf", "mime_type": "application/pdf", "data": "JVBERi0="}
    assert reading.messages("march.pdf", part) == [
        {"role": "user", "content": [{"type": "text", "text": "The document «march.pdf»."}, part]}
    ]


@pytest.mark.parametrize(
    ("code", "failure"),
    [
        ("assistant.quota_exceeded", "quota"),
        ("assistant.provider_rejected", "unreadable"),
        ("payload_too_large", "too_large"),
        ("assistant.tool_choice_unsupported", "unavailable"),
        ("assistant.unreachable", "unavailable"),
    ],
)
def test_each_refusal_is_a_reason_the_person_reads(code, failure):
    assert reading.failure_of(code) == failure
