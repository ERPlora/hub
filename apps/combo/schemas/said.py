"""What the reads that find what a write of Menus takes by the words a person said take, each with the names that write
gives its data, and what each one answers: the name the assistant's card says."""

from uuid import UUID

from ninja import Field, Schema
from pydantic import model_validator

from apps.combo.schemas.fields import (
    D_PRODUCT,
    D_PRODUCT_ID,
    SAY_WHICH_MENU,
    SAY_WHICH_PRODUCT,
    In,
    Reference,
    _named,
)
from apps.combo.schemas.references import _ComboOfIn, _GroupOfIn


class MenuSaidIn(_ComboOfIn):
    @model_validator(mode="after")
    def _menu_named(self):
        _named(self.combo_id, self.combo, SAY_WHICH_MENU)
        return self


class CourseSaidIn(_GroupOfIn):
    @model_validator(mode="after")
    def _course_named(self):
        self._group_named()
        return self


class ProductSaidIn(In):
    product_id: UUID | None = Field(None, description=D_PRODUCT_ID)
    product: Reference | None = Field(None, description=D_PRODUCT)

    @model_validator(mode="after")
    def _product_named(self):
        _named(self.product_id, self.product, SAY_WHICH_PRODUCT)
        return self


class NewProductSaidIn(In):
    new_product_id: UUID | None = Field(None, description="Id of the product that replaces the current one.")
    new_product: Reference | None = Field(
        None, description="SKU or name of the product that replaces the current one."
    )


class FoundOut(Schema):
    id: UUID | None = Field(description="Its id; none when nothing was said.")
    name: str = Field(description="Its name as the screens show it; empty when nothing was said.")


class CourseFoundOut(FoundOut):
    combo_name: str = Field(description="The name of the menu the course is in.")


class ChoiceFoundOut(FoundOut):
    """A choice, named by its product's name as the builder's «Remove» dialog says it."""

    group_name: str = Field(description="The name of the course the choice is in.")
    combo_name: str = Field(description="The name of the menu the choice is in.")
