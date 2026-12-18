"""The QR of a hub's website: its public address, or that address right at its catalog, the section's own anchor (to
print for the tables: it opens on the business's own domain too), as the file the editor downloads and as the card the
common QR piece prints. The code itself is drawn by ``base.qr``."""

from django.utils.translation import pgettext_lazy

from base.qr import public_url
from base.qr import qr_file as address_qr_file

#: What each QR opens, after the address, and the name its file starts with, in the language of whoever downloads it.
TARGETS = {
    "page": ("", pgettext_lazy("file name", "website-qr")),
    "catalog": ("#catalog", pgettext_lazy("file name", "website-catalog-qr")),
}


#: Each QR's card: the name of its page and its PDF, what scanning does and its title.
CARDS = {
    "page": (
        pgettext_lazy("file name", "Website QR code"),
        pgettext_lazy("QR card", "Scan to visit our website"),
        pgettext_lazy("QR card", "Website"),
    ),
    "catalog": (
        pgettext_lazy("file name", "Catalog QR code"),
        pgettext_lazy("QR card", "Scan to see our catalog"),
        pgettext_lazy("QR card", "Catalog"),
    ),
}


def target_url(slug: str, request, target: str) -> str:
    """The address the QR of ``target`` opens: the website's, or that one right at its catalog."""
    return public_url(slug, request) + TARGETS[target][0]


def qr_file(slug: str, request, image_format: str, target: str) -> dict:
    """The QR of ``target`` (``page`` or ``catalog``) of ``slug``'s website as the file the editor downloads."""
    return address_qr_file(target_url(slug, request, target), image_format, f"{TARGETS[target][1]}-{slug}")
