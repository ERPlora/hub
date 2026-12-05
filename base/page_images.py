"""An image of the active hub's files (``base.storage``) inside a page that loads nothing else: the A4 of an invoice,
printed offline (``base.pdf``) or framed by its screen. It goes as a ``data:`` image of :data:`SIDE` pixels a side at
most, what its paper shows at 300 dpi, whatever the size it was uploaded with. No ORM here.
"""

import base64
import io
import logging

from botocore.exceptions import BotoCoreError, ClientError
from django.core.files.storage import storages
from PIL import Image as PILImage

from base import images
from base.storage import hub_prefix
from base.tenancy.context import current_hub

logger = logging.getLogger(__name__)

#: 60 mm at 300 dpi.
SIDE = 709
#: What reading or decoding a missing, unreachable or broken file raises.
UNREADABLE = (OSError, BotoCoreError, ClientError, SyntaxError, ValueError, PILImage.DecompressionBombError)


def embedded(name: str) -> str:
    """The image ``name`` (its key under the active hub's prefix) as a ``data:`` address. Empty without a name, and for
    one that is missing, broken or of more pixels than a photo may have (``images.MAX_PIXELS``): the page goes without
    it and the log says which."""
    if not name:
        return ""
    key = f"{hub_prefix(current_hub().id)}/{name}"
    try:
        with storages["hub_files"].open(key) as file:
            webp = _webp(file.read())
    except UNREADABLE as failure:
        logger.warning("page images: %s is left out of its page (%s)", key, failure)
        return ""
    return f"data:image/webp;base64,{base64.b64encode(webp).decode('ascii')}"


def _webp(raw: bytes) -> bytes:
    with PILImage.open(io.BytesIO(raw)) as image:
        if image.width * image.height > images.MAX_PIXELS:
            raise ValueError(f"{image.width} × {image.height} pixels")
        return images.webp_within(image, SIDE)
