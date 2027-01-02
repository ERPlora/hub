"""What puts a menu on sale or takes it off the till (``combo.combo.set_active``, COMBO-F03), whether the till offers it
and why not, and how the writes of its courses and choices say their menu is left."""

from uuid import UUID

from ninja import Field, Schema

from apps.combo.schemas.fields import DeletedOut
from apps.combo.schemas.references import ComboRefIn


class ComboOnSaleIn(ComboRefIn):
    is_active: bool = Field(
        description="On sale (true) or off the till (false); it stays on the list of menus.", examples=[False]
    )


class BlockerOut(Schema):
    code: str = Field(
        description="combo.not_on_sale, combo.tax_category_inactive, combo.no_choices, combo.group_short or "
        "combo.no_catalog_price."
    )
    message: str = Field(description="Why, in a sentence in the caller's language.")
    group_id: UUID | None = Field(description="The course it is about, for combo.group_short; null otherwise.")


class CourseLeftOut(Schema):
    """A course of that menu, and how many of its choices the till offers now."""

    id: UUID = Field(description="The course's id.")
    name: str = Field(description="The course's name.")
    choices_on_offer: int = Field(description="Its choices the till offers now: available, and their product on sale.")


class MenuLeftOut(Schema):
    """The menu a course or a choice was written in, as that write leaves it."""

    id: UUID = Field(description="The menu's id.")
    name: str = Field(description="The menu's name.")
    groups: list[CourseLeftOut] = Field(description="Its courses, in their order.")
    sellable: bool = Field(description="Whether the till offers it now.")
    blockers: list[BlockerOut] = Field(description="Why the till does not offer it.")


class PartDeletedOut(DeletedOut):
    """A course or a choice removed, and how its menu is left."""

    menu_left: MenuLeftOut = Field(
        description="Its menu as the removal leaves it, and whether the till still offers it."
    )
