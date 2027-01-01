"""What publishing a menu on the menus' public page or taking it off answers (``combo.combo.publish`` and
``combo.combo.unpublish``, COMBO-F16), a menu as its builder reads it, with that page's address, and what the page's QR
card is asked in (``combo.qr.cards``, COMBO-F18)."""

from uuid import UUID

from ninja import Field, Schema
from pydantic import ConfigDict

from apps.combo.schemas.menus import ComboDetailOut


class ComboViewOut(ComboDetailOut):
    page_url: str = Field(
        description="The address of the menus' public page, where every published menu the till offers shows: the "
        "same for every menu of the business."
    )


class ComboPublishedOut(Schema):
    """How the menu is left: whether it shows (published, on sale and on the till) and where. Its courses are the
    builder's to read."""

    id: UUID = Field(description="The menu's id.")
    name: str = Field(description="The menu's name.")
    is_active: bool = Field(description="On sale.")
    is_published: bool = Field(description="Published: shown on the menus' public page while the till offers it.")
    sellable: bool = Field(description="Whether the till offers it now: a published menu shows on the page only then.")
    page_url: str = Field(description="The address of the menus' public page.")


class ComboQrCardsIn(Schema):
    model_config = ConfigDict(extra="forbid")
