"""Uploading and removing the business's logo (``base.business.logo_set``, ``base.business.logo_remove``, BASE-F134).

The original is kept as every image the business shows to anyone (``base.public_images``) in base's public folder, and
made once into the dots of a receipt printer (``base.logo_raster``): their rows in the business's row, for Printing, and
a 1-bit PNG beside the original, for the screen. Removing it keeps the files: named by their content, a page cached
with their address still finds them.
"""

import base64

from live.context import OperationContext
from live.operations import operation
from live.outbox import record_event

from base import events, public_images
from base.logo_raster import raster
from base.media import LOGO_FOLDER
from base.models.business_logo import BusinessLogo
from base.permissions import ADMINISTER_HUB
from base.queries.business_logo import logo_urls, print_name
from base.schemas.business import BusinessLogoOut, LogoRemoveIn
from base.schemas.public_images import ImageUploadIn
from base.services.single_row import locked_single_row


def _answer(ctx: OperationContext, name: str) -> dict:
    urls = logo_urls(ctx.scope)
    return {"id": name, "url": urls["logo_url"], "print_url": urls["logo_print_url"]}


# Not an assistant tool: it takes the image file the person picks in Settings › Business.
@operation(
    "base.business.logo_set",
    kind="command",
    permission=ADMINISTER_HUB,
    input=ImageUploadIn,
    output=BusinessLogoOut,
    not_for_models="system",
)
def logo_set(ctx: OperationContext, data: ImageUploadIn) -> dict:
    """Sets the business's logo from an uploaded JPG, PNG or WebP image, kept with a black and white version for the
    receipt printer; it replaces the one it had."""
    kept = public_images.keep(ctx, LOGO_FOLDER, data)
    printed = raster(base64.b64decode(data.data_base64))
    public_images.keep_made(ctx, LOGO_FOLDER, print_name(kept.name), printed.png)
    row = locked_single_row(BusinessLogo)
    row.name = kept.name
    row.print_width, row.print_height, row.print_rows = printed.width, printed.height, printed.rows
    row.save()
    record_event(ctx, events.BUSINESS_LOGO_CHANGED, {"logo": kept.name})
    return _answer(ctx, kept.name)


# Not an assistant tool: the logo is chosen and removed where its picture is seen, in Settings › Business.
@operation(
    "base.business.logo_remove",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=ADMINISTER_HUB,
    input=LogoRemoveIn,
    output=BusinessLogoOut,
    not_for_models="system",
)
def logo_remove(ctx: OperationContext, data: LogoRemoveIn) -> dict:
    """Removes the business's logo; nothing changes when it had none."""
    row = BusinessLogo.objects.select_for_update().exclude(name="").first()
    if row is not None:
        row.name, row.print_width, row.print_height, row.print_rows = "", 0, 0, b""
        row.save()
        record_event(ctx, events.BUSINESS_LOGO_CHANGED, {"logo": ""})
    return _answer(ctx, "")
