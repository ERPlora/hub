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
    first_name: str = Field(description="The person's first name, as this business shows it.", examples=["Lucía"])
    last_name: str = Field(description="Their last name.", examples=["Fernández"])
    contact_email: str = Field(
        description="An email to reach them; it gives and takes no access.", examples=["lucia@barmanolo.es"]
    )
    avatar_url: str = Field(
        description="Where this hub serves the photo; empty without one.",
        examples=["/p/media/0190f1c23b4a7d5e8f60718293a4b5c6/avatars/9b74c9897bac770f.webp"],
    )
    language: Language = Field(description="es or en; empty: the business's.", examples=["es"])
    theme_mode: ThemeMode = Field(description="system, light or dark; empty: the business's.", examples=["system"])
    palette: str = Field(
        description="The colours; empty: the business's.", examples=["ocean"], json_schema_extra=PALETTE_LIST
    )
    role: str = Field(
        description=(
            "The role that rules what the person may do here, by its name: the business's own as it named it, else "
            "their invitation's in the reader's language; empty without one."
        ),
        # Already a name: a mark of its own keeps the choices of a member's role, which are codes, from naming it.
        examples=["Camarero"],
        json_schema_extra={"choices_of": "role_name"},
    )
    has_pin: bool = Field(description="The person has a PIN for the shared tills.", examples=[True])
    current_pin_length: int | None = Field(
        description="How many digits the person's PIN has; null without one.", examples=[4]
    )
    pin_length: int = Field(description="How many digits a new PIN needs: the business's.", examples=[4])


class ProfileUpdateIn(Schema):
    first_name: str = Field(max_length=150, description="The first name this business shows.", examples=["Lucía"])
    last_name: str = Field(default="", max_length=150, description="The last name.", examples=["Fernández"])
    contact_email: str = Field(
        default="",
        max_length=254,
        description="An email to reach the person; it gives and takes no access.",
        examples=["lucia@barmanolo.es"],
    )


class PreferencesIn(Schema):
    """Only the fields sent change (an empty one: the business's); at least one."""

    language: Language | None = Field(
        default=None, description="es or en; empty: the business's. Not sent: unchanged.", examples=["es"]
    )
    theme_mode: ThemeMode | None = Field(
        default=None, description="system, light or dark; empty: the business's. Not sent: unchanged.", examples=["dark"]
    )
    palette: Palette | None = Field(
        default=None, description="The colours; empty: the business's. Not sent: unchanged.", examples=["forest"]
    )

    @model_validator(mode="after")
    def _something(self):
        if not self.model_dump(exclude_none=True):
            raise ValueError(str(NOTHING_TO_CHANGE))
        return self


class PreferencesOut(Schema):
    language: str = Field(
        description="The language now in use: the person's, else the business's.",
        examples=["es"],
        json_schema_extra=LANGUAGE_LIST,
    )
    theme_mode: str = Field(description="The person's theme; empty: the business's.", json_schema_extra=THEME_LIST)
    palette: str = Field(description="The person's colours; empty: the business's.", json_schema_extra=PALETTE_LIST)


class AvatarIn(Schema):
    content_type: Literal["image/jpeg", "image/png", "image/webp"] = Field(
        json_schema_extra=SYSTEM_DATUM, description="image/jpeg, image/png or image/webp.", examples=["image/jpeg"]
    )
    # 2 MB of bytes is 2 796 204 characters of base64.
    data_base64: str = Field(
        title=gettext_noop("Photo"),
        max_length=2_800_000,
        description="The photo, in base64 (2 MB at most).",
        examples=["/9j/4AAQSkZJRgABAQ..."],
    )


class AvatarOut(Schema):
    avatar_url: str = Field(
        description="Where this hub serves the photo; empty without one.",
        examples=["/p/media/0190f1c23b4a7d5e8f60718293a4b5c6/avatars/9b74c9897bac770f.webp"],
    )


class AvatarRemoveIn(Schema):
    """No input: one's own photo."""

