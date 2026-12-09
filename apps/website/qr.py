"""The QR of a hub's website: its public address, or that address right at its catalog, the section's own anchor (to
print for the tables: it opens on the business's own domain too), as the file the editor downloads. The code itself is
drawn by ``base.qr``."""

from django.utils.translation import pgettext_lazy

from base.qr import public_url
from base.qr import qr_file as address_qr_file

#: What each QR opens, after the address, and the name its file starts with, in the language of whoever downloads it.
TARGETS = {
    "page": ("", pgettext_lazy("file name", "website-qr")),
    "catalog": ("#catalog", pgettext_lazy("file name", "website-catalog-qr")),
}


def qr_file(slug: str, request, image_format: str, target: str) -> dict:
    """The QR of ``target`` (``page`` or ``catalog``) of ``slug``'s website as the file the editor downloads."""
    anchor, name = TARGETS[target]
    return address_qr_file(public_url(slug, request) + anchor, image_format, f"{name}-{slug}")
