"""Schemas of the pass to erplora.com (``base.saas_pass.create``)."""

from typing import Literal

from django.utils.translation import gettext_noop
from ninja import Schema
from pydantic import Field


class SaasPassIn(Schema):
    #: Where the pass leads on erplora.com: this business's plan or this business (ACCOUNTS-F29 of the SaaS).
    next: Literal["plan", "business"] = Field(title=gettext_noop("Where to go"), json_schema_extra={"choices_of": "saas_page"})


class SaasPassOut(Schema):
    #: erplora.com's door with the signed pass: it opens for a minute, once.
    url: str
