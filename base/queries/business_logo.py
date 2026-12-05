"""The business's logo, for whoever needs it: its addresses (Settings › Business, the booking page), its file (the
A4 of an invoice) and its dots for the receipt printer (Printing). Read from the business's row (``BusinessLogo``),
never another business's."""

import base64

from live.context import Scope

from base.media import LOGO_FOLDER
from base.models.business_logo import BusinessLogo
from base.operations import hub_id
from base.storage import media_url

#: What the print version of ``<name>.<ext>`` is called, next to it.
PRINT_SUFFIX = ".print.png"


def print_name(name: str) -> str:
    """The file of the print version of the logo ``name``."""
    return f"{name.rsplit('.', 1)[0]}{PRINT_SUFFIX}"


def _name() -> str:
    return BusinessLogo.objects.values_list("name", flat=True).first() or ""


def logo_file() -> str:
    """The logo's file under its business's prefix, for whoever prints it (``base.page_images``); empty without one."""
    name = _name()
    return f"{LOGO_FOLDER}{name}" if name else ""


def logo_urls(scope: Scope) -> dict[str, str]:
    """Where ``scope``'s business serves its logo and its print version, from its own address; empty without one."""
    name = _name()
    if not name:
        return {"logo_url": "", "logo_print_url": ""}
    hub = hub_id(scope)
    return {
        "logo_url": media_url(hub, f"{LOGO_FOLDER}{name}"),
        "logo_print_url": media_url(hub, f"{LOGO_FOLDER}{print_name(name)}"),
    }


def logo_url(scope: Scope) -> str:
    """Where ``scope``'s business serves its logo; empty without one."""
    return logo_urls(scope)["logo_url"]


def print_logo() -> dict | None:
    """The logo as the receipt printer copies it to the paper: ``{"width", "height", "data"}``, ``data`` the packed
    rows in base64; ``None`` without a logo."""
    row = BusinessLogo.objects.exclude(name="").first()
    if row is None:
        return None
    return {"width": row.print_width, "height": row.print_height, "data": base64.b64encode(row.print_rows).decode()}
