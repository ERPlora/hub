"""What shows a menu on the menus' public page or takes it off (``combo.combo.set_published``, COMBO-F16), and a menu as
its builder reads it: with that page's address."""

from ninja import Field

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
