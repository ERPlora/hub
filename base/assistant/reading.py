"""Reading a document with the assistant, for a form it fills (a received invoice, a printer's configuration sheet):
the part of a turn that sends the document, the message it goes in, and the reason the person reads when the gateway
refuses the turn (``once.Failed``).

What the assistant cannot read is never sent: a damaged or locked PDF or an image the assistant does not take would
still cost a message and come back empty or made up.
"""

import base64
import io

import pypdfium2 as pdfium
from PIL import Image, UnidentifiedImageError

from base import images

#: The longest side of a photo sent to be read: a receipt's small print still reads.
READ_SIDE = 2048
#: The most of a PDF the assistant takes as an attachment (12 MiB in base64).
MAX_READ_BYTES = 9 * 1024 * 1024
#: What Pillow raises for bytes that are no image it can open.
UNREADABLE_IMAGE = (OSError, ValueError, UnidentifiedImageError, Image.DecompressionBombError)
#: The gateway's refusals that say why a document was not read; any other is an assistant that did not answer. Whether
#: one is tried again is the gateway's to say (``retriable``), never this list's.
FAILURES = {
    "assistant.quota_exceeded": "quota",
    "assistant.provider_rejected": "unreadable",
    "payload_too_large": "too_large",
}


class NotRead(Exception):
    """Why a document is not sent to be read: ``unsupported``, ``unreadable`` or ``too_large``."""

    def __init__(self, failure: str):
        super().__init__(failure)
        self.failure = failure


def attachment(raw: bytes, content_type: str, name: str) -> dict:
    """The part of a turn that sends ``raw`` to be read: a PDF whole, a photo as a smaller WebP; else ``NotRead``."""
    if content_type == "application/pdf":
        return _pdf(raw, name)
    if content_type.startswith("image/"):
        return photo(raw)
    raise NotRead("unsupported")


def messages(name: str, part: dict) -> list[dict]:
    return [{"role": "user", "content": [{"type": "text", "text": f"The document «{name}»."}, part]}]


def failure_of(code: str) -> str:
    return FAILURES.get(code, "unavailable")


def _pdf(raw: bytes, name: str) -> dict:
    if len(raw) > MAX_READ_BYTES:
        raise NotRead("too_large")
    try:
        pdfium.PdfDocument(raw).close()
    except pdfium.PdfiumError:
        raise NotRead("unreadable") from None
    data = base64.b64encode(raw).decode("ascii")
    return {"type": "input_file", "filename": name, "mime_type": "application/pdf", "data": data}


def photo(raw: bytes) -> dict:
    """The part of a turn that sends the photo ``raw`` as a smaller WebP; ``NotRead`` when it is no image or too large."""
    try:
        with Image.open(io.BytesIO(raw)) as image:
            if image.width * image.height > images.MAX_PIXELS:
                raise NotRead("too_large")
            webp = images.webp_within(image, READ_SIDE)
    except UNREADABLE_IMAGE:
        raise NotRead("unreadable") from None
    return {"type": "image_url", "image_url": {"url": f"data:image/webp;base64,{base64.b64encode(webp).decode('ascii')}"}}
