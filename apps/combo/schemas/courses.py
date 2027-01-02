"""The courses of a menu: what one is made, changed or put in order with, and how one reads back with its choices."""

from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ValidationInfo, field_validator, model_validator

from apps.combo.schemas.choices import OptionOut
from apps.combo.schemas.fields import (
    D_MAX,
    D_MIN,
    D_REPEAT,
    EX_COURSE_ID,
    SAY_WHICH_MENU,
    GroupIds,
    Name,
    Picks,
    _ceiling,
    _named,
)
from apps.combo.schemas.on_sale import MenuLeftOut
from apps.combo.schemas.references import ComboRefIn, GroupRefIn, _ComboOfIn
from base.schemas.assistant import no_limit


class GroupIn(_ComboOfIn):
    name: Name = Field(description="The course's name («Starters», «Mains», «Drink»).", examples=["Desserts"])
    min_choices: Picks = Field(1, description=D_MIN, examples=[1])
    max_choices: Picks = Field(1, description=D_MAX, json_schema_extra=no_limit(), examples=[1])
    allow_repeat: bool = Field(False, description=D_REPEAT, examples=[False])

    @field_validator("max_choices")
    @classmethod
    def _not_below_floor(cls, value: int, info: ValidationInfo) -> int:
        _ceiling(info.data.get("min_choices"), value)
        return value

    @model_validator(mode="after")
    def _menu_named(self):
        _named(self.combo_id, self.combo, SAY_WHICH_MENU)
        return self


class GroupRecoverIn(GroupIn):
    """A course of a separate copy its menu no longer has: what ``combo.group.create`` takes."""

    stands_for: UUID = Field(description="The course of the copy it is made again for, by its id there.")


class GroupPatchIn(GroupRefIn):
    """Only the fields sent change; the ceiling is checked against what the course keeps."""

    name: Name | None = Field(None, description="New name.", examples=["Drinks"])
    min_choices: Picks | None = Field(None, description=D_MIN, examples=[0])
    max_choices: Picks | None = Field(None, description=D_MAX, json_schema_extra=no_limit(), examples=[2])
    allow_repeat: bool | None = Field(None, description=D_REPEAT, examples=[True])

    @field_validator("max_choices")
    @classmethod
    def _not_below_floor(cls, value: int | None, info: ValidationInfo) -> int | None:
        _ceiling(info.data.get("min_choices"), value)
        return value


class GroupReorderIn(ComboRefIn):
    group_ids: GroupIds = Field(
        title=gettext_noop("Courses"),
        description="Every course of the menu, by id, in the new order.",
        examples=[[EX_COURSE_ID, "0193f2a4-7e3a-7d5c-9f4b-6a7b8c9d0e12", "0193f2a4-7f4b-7e6d-8a5c-7b8c9d0e1f23"]],
    )


class GroupOut(Schema):
    id: UUID = Field(description="The course's id.")
    combo_id: UUID = Field(description="The id of the menu it is in.")
    name: str = Field(description="The course's name («Starters»).")
    min_choices: int = Field(description=D_MIN)
    max_choices: int = Field(description="Maximum picks; 0 means no limit.")
    allow_repeat: bool = Field(description=D_REPEAT)
    sort_order: int = Field(description="Its position in the menu, the order the till asks the courses in.")
    options: list[OptionOut] = Field(description="Its choices, in the order the till shows them.")


class GroupSavedOut(GroupOut):
    """A course just added or changed, or its new choices, and how its menu is left."""

    menu_left: MenuLeftOut = Field(description="Its menu as the write leaves it, and whether the till offers it now.")


class CourseNamedOut(GroupOut):
    """A course as the assistant's card names it: by its name, followed by its menu."""

    combo_name: str = Field(description="The name of the menu the course is in.")
