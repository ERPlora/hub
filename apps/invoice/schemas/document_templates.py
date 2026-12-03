"""Schemas of the business's document templates: the list, one template, saving and deleting one, and its own logo."""

import re
from typing import Annotated
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import AfterValidator, BeforeValidator, StringConstraints, model_validator

from apps.invoice.models_template import NAME_MAX_LENGTH
from apps.invoice.schemas.blocks import BLOCKS, MAX_BLOCKS, Blocks, BlockOut
from apps.invoice.schemas.fields import _refused, _text
from base.schemas.assistant import IN_OWN_WORDS, names
from base.schemas.public_images import ImageUploadIn

NAME_REQUIRED = _("Write the template's name.")
COLOR_INVALID = _("That colour is not valid.")
NOTES_MAX_LENGTH = 2000

A_TEMPLATE = names("invoice.template.get", by="template_id")
TEMPLATE_ID = "Id of the template (from invoice.template.list)."
#: How the card titles the template a write acts on.
A_TEMPLATE_TITLE = gettext_noop("Document template")
COLOR = "Its colour as #rrggbb, such as #0091ce."
NOTES = "The footer note new documents start with; empty for none."
LOGO_URL = "The logo its documents show: its own, else the business's; empty when there is neither."


def _lowercase(value):
    return value.strip().lower() if isinstance(value, str) else value


def _color(value: str) -> str:
    if not re.fullmatch(r"#[0-9a-f]{6}", value):
        raise ValueError(str(COLOR_INVALID))
    return value


Color = Annotated[str, BeforeValidator(_lowercase), AfterValidator(_color)]


class TemplateListIn(Schema):
    """The business's templates."""


class TemplateRefIn(Schema):
    template_id: UUID = Field(title=A_TEMPLATE_TITLE, description=TEMPLATE_ID, json_schema_extra=A_TEMPLATE)


class TemplateSaveIn(Schema):
    """A new template, or what changes of one: only what is sent."""

    template_id: UUID | None = Field(
        None,
        title=A_TEMPLATE_TITLE,
        description=TEMPLATE_ID + " Leave it out to make a new template.",
        json_schema_extra=A_TEMPLATE,
    )
    name: _text(NAME_MAX_LENGTH) | None = Field(
        None, description="Its name, one of its own (required for a new one).", json_schema_extra=IN_OWN_WORDS
    )
    color: Color | None = Field(
        None,
        title=gettext_noop("Template colour"),
        description=COLOR + " A new one without it takes the documents' colour.",
    )
    is_default: bool | None = Field(
        None, description="True: new quotes and invoices start from it (no other does any more); false: not."
    )
    blocks: Blocks | None = Field(
        None, max_length=MAX_BLOCKS, description=BLOCKS + " The blocks given replace the ones it had."
    )
    notes: _text(NOTES_MAX_LENGTH) | None = Field(None, description=NOTES, json_schema_extra=IN_OWN_WORDS)

    @model_validator(mode="after")
    def _named(self):
        if self.name == "" or (self.template_id is None and self.name is None):
            raise _refused(type(self).__name__, "name", str(NAME_REQUIRED), self.name)
        return self


class TemplateLogoIn(ImageUploadIn):
    template_id: UUID = Field(description=TEMPLATE_ID)
    filename: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)] = Field(
        description="The name of the image file."
    )


class TemplateRowOut(Schema):
    id: UUID
    name: str
    is_default: bool = Field(description="Whether new quotes and invoices start from it.")
    color: str = Field(description=COLOR)
    logo_url: str = Field(description=LOGO_URL)
    own_logo: bool = Field(description="Whether the logo is its own and not the business's.")


class TemplateOut(TemplateRowOut):
    blocks: list[BlockOut] = Field(description="The free blocks new documents start with, in their order.")
    notes: str = Field(description=NOTES)


class TemplateListOut(Schema):
    templates: list[TemplateRowOut] = Field(description="The business's templates, by name.")


class TemplateDeletedOut(Schema):
    id: UUID
    name: str
