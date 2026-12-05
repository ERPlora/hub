"""An expense's document in the business's file store, without the ORM: what kind of file it is, where it is kept, the
name Files shows it with and the part of an assistant's turn that sends it to be read.

What the assistant cannot read is never sent: a damaged or locked PDF or an image the assistant does not take would
still cost a message and come back empty or made up.
"""

import base64
import io
import re
import uuid

import pypdfium2 as pdfium
from django.core.files.base import ContentFile
from django.core.files.storage import storages
from django.http import FileResponse
from live.context import Scope
from PIL import Image, UnidentifiedImageError

from base import images
from base.files import read as files_read
from base.files.names import served
from base.operations import hub_id
from base.storage import hub_prefix

#: The longest side of a photo sent to be read: a receipt's small print still reads.
READ_SIDE = 2048
#: The most of a PDF the assistant takes as an attachment (12 MiB in base64).
MAX_READ_BYTES = 9 * 1024 * 1024
#: The images the assistant takes as they are, by Pillow's name of their format, and the extension each is kept with.
IMAGE_EXTENSIONS = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp", "GIF": "gif"}
_UNSAFE = re.compile(r"[/\\\x00-\x1f]+")
_EXTENSION = re.compile(r"[a-z0-9]{1,8}")
_UNREADABLE_IMAGE = (OSError, ValueError, UnidentifiedImageError, Image.DecompressionBombError)


class NotRead(Exception):
    """Why a document is not sent to be read (``Expense.Failure``)."""

    def __init__(self, failure: str):
        super().__init__(failure)
        self.failure = failure


def sniff(raw: bytes, name: str) -> tuple[str, str]:
    """The type of the file ``raw`` by its first bytes (a PDF, or an image the assistant takes), else by the extension of
    ``name``; and the extension it is kept with."""
    if raw.startswith(b"%PDF-"):
        return "application/pdf", "pdf"
    try:
        with Image.open(io.BytesIO(raw)) as image:
            found = image.format or ""
    except _UNREADABLE_IMAGE:
        found = ""
    if found in IMAGE_EXTENSIONS:
        return Image.MIME[found], IMAGE_EXTENSIONS[found]
    content_type, _preview = served(name)
    extension = name.rpartition(".")[2].lower() if "." in name else ""
    return content_type, extension if content_type != "application/octet-stream" and _EXTENSION.fullmatch(extension) else "bin"


def _key(scope: Scope, relative: str) -> str:
    return f"{hub_prefix(hub_id(scope))}/{relative}"


def keep(scope: Scope, relative: str, raw: bytes) -> None:
    storages["hub_files"].save(_key(scope, relative), ContentFile(raw))


def read(scope: Scope, relative: str) -> bytes:
    with storages["hub_files"].open(_key(scope, relative), "rb") as kept:
        return kept.read()


def forget(scope: Scope, relative: str) -> None:
    storages["hub_files"].delete(_key(scope, relative))


def streamed(hub: uuid.UUID, described: dict, *, inline: bool) -> FileResponse:
    """The document ``described`` by ``expense.expense.file``, served as Files serves a file."""
    opened = storages["hub_files"].open(f"{hub_prefix(hub)}/{described['key']}", "rb")
    return files_read.streamed(opened, described, inline=inline)


def shown_name(*, issue_date, supplier_name: str, number: str, file_name: str, extension: str) -> str:
    """«<date> <supplier> <number>.<extension>», what is known of them; the uploaded name when nothing is."""
    words = [issue_date.isoformat() if issue_date else "", supplier_name, number]
    said = " ".join(_UNSAFE.sub("-", word).strip() for word in words if word.strip())
    return f"{said}.{extension}" if said else file_name


def attachment(raw: bytes, content_type: str, name: str) -> dict:
    """The part of a turn that sends ``raw`` to be read: a PDF whole, a photo as a smaller WebP; else ``NotRead``."""
    if content_type == "application/pdf":
        return _pdf(raw, name)
    if content_type.startswith("image/"):
        return _photo(raw)
    raise NotRead("unsupported")


def _pdf(raw: bytes, name: str) -> dict:
    if len(raw) > MAX_READ_BYTES:
        raise NotRead("too_large")
    try:
        pdfium.PdfDocument(raw).close()
    except pdfium.PdfiumError:
        raise NotRead("unreadable") from None
    data = base64.b64encode(raw).decode("ascii")
    return {"type": "input_file", "filename": name, "mime_type": "application/pdf", "data": data}


def _photo(raw: bytes) -> dict:
    try:
        with Image.open(io.BytesIO(raw)) as image:
            if image.width * image.height > images.MAX_PIXELS:
                raise NotRead("too_large")
            webp = images.webp_within(image, READ_SIDE)
    except _UNREADABLE_IMAGE:
        raise NotRead("unreadable") from None
    return {"type": "image_url", "image_url": {"url": f"data:image/webp;base64,{base64.b64encode(webp).decode('ascii')}"}}
