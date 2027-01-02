"""What an upload of an image anyone sees on the business's own pages takes (``base.public_images``)."""

from typing import Annotated, Literal

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict, StringConstraints
from base.schemas.assistant import SYSTEM_DATUM

ImageType = Literal["image/jpeg", "image/png", "image/webp"]

#: 5 MB of bytes is 6 990 508 characters of base64.
IMAGE_BASE64_MAX = 7_000_000


class ImageUploadIn(Schema):
    model_config = ConfigDict(extra="forbid")

    filename: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)] = Field(
        title=gettext_noop("File name"), description="The image's file name.", examples=["logo-bar-manolo.png"]
    )
    content_type: ImageType = Field(
        json_schema_extra=SYSTEM_DATUM, description="image/jpeg, image/png or image/webp.", examples=["image/png"]
    )
    data_base64: str = Field(
        title=gettext_noop("Image"),
        max_length=IMAGE_BASE64_MAX,
        description="The file, in base64 (5 MB at most).",
        examples=["iVBORw0KGgoAAAANSUhEUg..."],
    )
