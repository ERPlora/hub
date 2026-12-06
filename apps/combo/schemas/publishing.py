"""What shows a menu on the menus' public page or takes it off (``combo.combo.set_published``, COMBO-F16) and what it
answers, and a menu as its builder reads it: with that page's address."""

from uuid import UUID

from ninja import Field, Schema

from apps.combo.schemas.fields import D_PUBLISHED
from apps.combo.schemas.menus import ComboDetailOut
from apps.combo.schemas.references import ComboRefIn


class ComboPublishIn(ComboRefIn):
    is_published: bool = Field(description=D_PUBLISHED + " Nothing else of it changes.")


class ComboViewOut(ComboDetailOut):
    page_url: str = Field(
        description="The address of the menus' public page, where every published menu the till offers shows: the "
        "same for every menu of the business."
    )


class ComboPublishedOut(Schema):
    """How the menu is left: whether it shows (published, on sale and on the till) and where. Its courses are the
    builder's to read."""

    id: UUID
    name: str
    is_active: bool = Field(description="On sale.")
    is_published: bool
    sellable: bool = Field(description="Whether the till offers it now: a published menu shows on the page only then.")
    page_url: str = Field(description="The address of the menus' public page.")
