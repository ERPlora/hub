"""The chat page's QR as the file the settings' window downloads and the assistant hands the person."""

from ninja import Field

from base.qr import QrOut
from base.schemas.assistant import A_HANDED_FILE


class PageQrOut(QrOut):
    content_base64: str = Field(
        description="The image, in base64.", examples=["iVBORw0KGgoAAAANSUhEUgAA"], json_schema_extra=A_HANDED_FILE
    )
