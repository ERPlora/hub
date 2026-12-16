"""A file that comes in base64 in the body of a request (the photos and files of a Chat message, the attachments of an
email): what its schema checks before the operation stores it."""

import base64
import binascii
from typing import Annotated

from django.utils.translation import gettext_lazy as _
from pydantic import AfterValidator

FILE_UNREADABLE = _("This file could not be read.")


def _decodable(value: str) -> str:
    try:
        base64.b64decode(value, validate=True)
    except (binascii.Error, ValueError):
        raise ValueError(str(FILE_UNREADABLE)) from None
    return value


#: The file, in base64; one that does not decode is refused by its field.
Base64Data = Annotated[str, AfterValidator(_decodable)]


def size_of(data: str) -> int:
    """The bytes the base64 ``data`` holds, without decoding it."""
    return len(data) * 3 // 4 - data[-2:].count("=")
