"""Schemas of the pass to erplora.com (``base.saas_pass.create``)."""

from typing import Literal

from django.utils.translation import gettext_noop
from ninja import Schema
from pydantic import Field


class SaasPassIn(Schema):
    next: Literal["plan", "business"] = Field(
        title=gettext_noop("Where to go"),
        description="Where the pass leads on erplora.com: plan, this business's plan; business, its panel.",
        examples=["plan"],
        json_schema_extra={"choices_of": "saas_page"},
    )


class SaasPassOut(Schema):
    url: str = Field(
        description="erplora.com's door with the signed pass: it opens for a minute, once.",
        examples=["https://erplora.com/hub-pass/?pass=eyJ1IjoiMDE5MGYwYTEiLCJoIjoiYmFyLW1hbm9sbyJ9..."],
    )
