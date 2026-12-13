"""An expense's document in the business's file store, without the ORM: what kind of file it is, where it is kept and
the name Files shows it with. The part of an assistant's turn that sends it to be read is ``base.assistant.reading``'s.
"""

import io
import re
import uuid

from django.core.files.storage import storages
from django.http import FileResponse
from live.context import Scope
from PIL import Image

from base.assistant.reading import UNREADABLE_IMAGE
from base.files import read as files_read
from base.files.names import served
from base.operations import hub_id
from base.storage import hub_prefix

#: The images the assistant takes as they are, by Pillow's name of their format, and the extension each is kept with.
IMAGE_EXTENSIONS = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp", "GIF": "gif"}
_UNSAFE = re.compile(r"[/\\\x00-\x1f]+")
_EXTENSION = re.compile(r"[a-z0-9]{1,8}")


def sniff(raw: bytes, name: str) -> tuple[str, str]:
    """The type of the file ``raw`` by its first bytes (a PDF, or an image the assistant takes), else by the extension of
    ``name``; and the extension it is kept with."""
    if raw.startswith(b"%PDF-"):
        return "application/pdf", "pdf"
    try:
        with Image.open(io.BytesIO(raw)) as image:
            found = image.format or ""
    except UNREADABLE_IMAGE:
        found = ""
    if found in IMAGE_EXTENSIONS:
        return Image.MIME[found], IMAGE_EXTENSIONS[found]
    content_type, _preview = served(name)
    extension = name.rpartition(".")[2].lower() if "." in name else ""
    return content_type, extension if content_type != "application/octet-stream" and _EXTENSION.fullmatch(extension) else "bin"


def _key(scope: Scope, relative: str) -> str:
    return f"{hub_prefix(hub_id(scope))}/{relative}"


def read(scope: Scope, relative: str) -> bytes:
    with storages["hub_files"].open(_key(scope, relative), "rb") as kept:
        return kept.read()


def streamed(hub: uuid.UUID, described: dict, *, inline: bool) -> FileResponse:
    """The document ``described`` by ``expense.expense.file``, served as Files serves a file."""
    opened = storages["hub_files"].open(f"{hub_prefix(hub)}/{described['key']}", "rb")
    return files_read.streamed(opened, described, inline=inline)


def shown_name(*, issue_date, supplier_name: str, number: str, file_name: str, extension: str) -> str:
    """«<date> <supplier> <number>.<extension>», what is known of them; the uploaded name when nothing is."""
    words = [issue_date.isoformat() if issue_date else "", supplier_name, number]
    said = " ".join(_UNSAFE.sub("-", word).strip() for word in words if word.strip())
    # A trailing dot («S.L.») would be doubled by the one before the extension.
    said = said.rstrip(". ")
    return f"{said}.{extension}" if said else file_name
