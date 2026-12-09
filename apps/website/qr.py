"""The QR of a hub's website: its public address, or that address right at its catalog, the section's own anchor (to
print for the tables: it opens on the business's own domain too), as the file the editor downloads. The code itself is
drawn by ``base.qr``."""

from base.qr import public_url
from base.qr import qr_file as address_qr_file

#: What each QR opens, after the address, and the name its file starts with.
TARGETS = {"page": ("", "website-qr"), "catalog": ("#catalog", "website-catalog-qr")}


def qr_file(slug: str, request, image_format: str, target: str) -> dict:
    """The QR of ``target`` (``page`` or ``catalog``) of ``slug``'s website as the file the editor downloads."""
    anchor, name = TARGETS[target]
    return address_qr_file(public_url(slug, request) + anchor, image_format, f"{name}-{slug}")
