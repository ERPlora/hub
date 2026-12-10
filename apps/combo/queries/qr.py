"""The QR of the menus' public page (COMBO-F18): the file «Share and QR» downloads, a PNG to print or an SVG to scale."""

from django.utils.translation import pgettext
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.combo.schemas.publishing import ComboQrIn
from base.qr import QrOut, qr_file

from .page import page_url


# Not an assistant tool: a file to download from the menu's builder.
@operation("combo.qr.get", kind="query", permission="combo.view", input=ComboQrIn, output=QrOut, ai=INTERNAL)
def get_qr(ctx: OperationContext, data: ComboQrIn) -> dict:
    return qr_file(page_url(ctx), data.format, f"{pgettext('file name', 'menu-qr')}-{ctx.scope.key}")
