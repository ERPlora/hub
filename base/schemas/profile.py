"""Schemas of the person's profile, preferences and avatar (``base.profile.*``)."""

from typing import Literal, get_args

from django.utils.translation import gettext_lazy as _, gettext_noop
from ninja import Schema
from pydantic import Field, model_validator
from base.schemas.assistant import SYSTEM_DATUM

NOTHING_TO_CHANGE = _("Nothing to change.")

Language = Literal["", "es", "en"]
ThemeMode = Literal["", "system", "light", "dark"]
Palette = Literal["", "erplora", "terracotta", "corporate", "minimal", "forest", "ocean", "violet"]
#: An answer's language, theme or palette, declared as the closed list it is without checking it again.
LANGUAGE_LIST = {"enum": list(get_args(Language))}
THEME_LIST = {"enum": list(get_args(ThemeMode))}
PALETTE_LIST = {"enum": list(get_args(Palette))}


class ProfileIn(Schema):
    """No input: the profile is always the person's who asks."""


class ProfileOut(Schema):
    first_name: str
    last_name: str
    contact_email: str
    avatar_url: str = Field(description="Where this hub serves the photo; empty without one.")
    language: Language = Field(description="Empty: the business's.")
    theme_mode: ThemeMode = Field(description="Empty: the business's.")
    palette: str = Field(description="Empty: the business's.", json_schema_extra=PALETTE_LIST)
    role: str = Field(
        description=(
            "The role that rules what the person may do here, by its name: the business's own as it named it, else "
            "their invitation's in the reader's language; empty without one."
        ),
        # Already a name: a mark of its own keeps the choices of a member's role, which are codes, from naming it.
        json_schema_extra={"choices_of": "role_name"},
    )
    has_pin: bool
    current_pin_length: int | None = Field(description="How many digits the person's PIN has; null without one.")
    pin_length: int = Field(description="How many digits a new PIN needs: the business's.")


class ProfileUpdateIn(Schema):
    first_name: str = Field(max_length=150)
    last_name: str = Field(default="", max_length=150)
    contact_email: str = Field(default="", max_length=254)


class PreferencesIn(Schema):
    """Only the fields sent change (an empty one: the business's); at least one."""

    language: Language | None = None
    theme_mode: ThemeMode | None = None
    palette: Palette | None = None

    @model_validator(mode="after")
    def _something(self):
        if not self.model_dump(exclude_none=True):
            raise ValueError(str(NOTHING_TO_CHANGE))
        return self


class PreferencesOut(Schema):
    language: str = Field(description="The language now in use: the person's, else the business's.", json_schema_extra=LANGUAGE_LIST)
    theme_mode: str = Field(json_schema_extra=THEME_LIST)
    palette: str = Field(json_schema_extra=PALETTE_LIST)


class AvatarIn(Schema):
    content_type: Literal["image/jpeg", "image/png", "image/webp"] = Field(json_schema_extra=SYSTEM_DATUM)
    # 2 MB of bytes is 2 796 204 characters of base64.
    data_base64: str = Field(title=gettext_noop("Photo"), max_length=2_800_000, description="The photo, in base64 (2 MB at most).")


class AvatarOut(Schema):
    avatar_url: str


class AvatarRemoveIn(Schema):
    """No input: one's own photo."""

