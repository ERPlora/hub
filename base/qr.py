"""The QR code of an address of the hub, in PNG (to print) or SVG (to scale), and the hub's public address it starts
from. The website's QR, the menus page's QR and each table's QR of Online orders are drawn here; the first two are
downloaded as files (``qr_file``), which their routes serve as the image they are (``served``).

Drawn with ``qrcode`` (the library VeriFactu's QR already uses, ``apps/verifactu/chain.py``), medium error correction,
the standard quiet zone of four modules.
"""

import base64
import io
from typing import Literal

import qrcode
import qrcode.constants
import qrcode.image.pil
import qrcode.image.svg
from django.conf import settings
from django.http import HttpRequest, HttpResponse
from ninja import Field, Schema

#: Quiet zone around the code, in modules (the standard's four).
BORDER = 4
#: Pixels per module in the PNG: 10 gives a ~330 px image for a short address, sharp when printed at 3 cm.
BOX_SIZE = 10


def public_url(slug: str, request=None) -> str:
    """The hub's public address: as the browser reached it (scheme, host and port), or ``https://<slug>.<domain>/``."""
    if request is not None:
        return request.build_absolute_uri("/")
    return f"https://{slug}.{settings.HUB_BASE_DOMAIN}/"


def qr_image(url: str, image_format: str) -> bytes:
    """The QR of ``url`` as a PNG or an SVG document."""
    code = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=BORDER, box_size=BOX_SIZE)
    code.add_data(url)
    code.make(fit=True)
    if image_format == "svg":
        return code.make_image(image_factory=qrcode.image.svg.SvgPathImage).to_string()
    buffer = io.BytesIO()
    code.make_image(image_factory=qrcode.image.pil.PilImage).save(buffer, format="PNG")
    return buffer.getvalue()


CONTENT_TYPES = {"png": "image/png", "svg": "image/svg+xml"}
#: What a QR's route answers, for the OpenAPI schema: the image (``served``), or the JSON to a caller that asks only JSON.
QR_OPENAPI = {
    "responses": {
        200: {
            "description": "The QR as the image it is, or the operation's JSON when only JSON is accepted.",
            "content": {
                "image/png": {"schema": {"type": "string", "format": "binary"}},
                "image/svg+xml": {"schema": {"type": "string"}},
            },
        }
    }
}


class QrFileIn(Schema):
    format: Literal["png", "svg"] = Field("png", description="png (to print) or svg (to scale).", examples=["svg"])


class QrOut(Schema):
    format: Literal["png", "svg"]
    url: str = Field(description="The address the QR opens.")
    content_type: str
    filename: str
    content_base64: str


def qr_file(url: str, image_format: str, name: str) -> dict:
    """The QR of ``url`` as the file a person downloads, ``<name>.<format>``."""
    return {
        "format": image_format,
        "url": url,
        "content_type": CONTENT_TYPES[image_format],
        "filename": f"{name}.{image_format}",
        "content_base64": base64.b64encode(qr_image(url, image_format)).decode("ascii"),
    }


def served(request: HttpRequest, qr: QrOut) -> HttpResponse | QrOut:
    """The QR as the image file it is, or the operation's JSON for a caller that only accepts JSON."""
    accepts = request.headers.get("Accept", "")
    if "application/json" in accepts and "image/" not in accepts:
        return qr
    return HttpResponse(
        base64.b64decode(qr.content_base64),
        content_type=qr.content_type,
        headers={"Content-Disposition": f'attachment; filename="{qr.filename}"'},
    )
