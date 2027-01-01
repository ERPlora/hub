"""Schemas of the business's document templates: the list, one template, making, changing and deleting one, and its own
logo."""

import re
from typing import Annotated
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import AfterValidator, BeforeValidator, StringConstraints

from apps.invoice.models_template import NAME_MAX_LENGTH
from apps.invoice.schemas.blocks import BLOCKS, MAX_BLOCKS, Blocks, BlockOut
from apps.invoice.schemas.fields import EXAMPLE_TEMPLATE_ID, _text
from base.schemas.assistant import AN_ATTACHED_FILE, IN_OWN_WORDS, colour, names
from base.schemas.public_images import IMAGE_BASE64_MAX, ImageType, ImageUploadIn

COLOR_INVALID = _("That colour is not valid.")
NOTES_MAX_LENGTH = 2000

A_TEMPLATE = names("invoice.template.get", by="template_id")
TEMPLATE_ID = "Id of the template (from invoice.template.list)."
#: How the card titles the template a write acts on.
A_TEMPLATE_TITLE = gettext_noop("Document template")
COLOR = "Its colour as #rrggbb, such as #0091ce."
NAME = "Its name, one of its own."
NOTES = "The footer note new documents start with; empty for none."
LOGO_URL = "The logo its documents show: its own, else the business's; empty when there is neither."


def _lowercase(value):
    return value.strip().lower() if isinstance(value, str) else value


def _color(value: str) -> str:
    if not re.fullmatch(r"#[0-9a-f]{6}", value):
        raise ValueError(str(COLOR_INVALID))
    return value


Color = Annotated[str, BeforeValidator(_lowercase), AfterValidator(_color), Field(json_schema_extra=colour())]
Name = _text(NAME_MAX_LENGTH, min_length=1)


class TemplateLinkOut(Schema):
    """The template whose logo and colour a quote or an invoice shows."""

    id: UUID = Field(description="Id of the template.")
    name: str = Field(description="Its name.")


#: The template a new quote or manual invoice is born from.
StartingTemplate = Annotated[
    UUID | None,
    Field(
        title=A_TEMPLATE_TITLE,
        description=TEMPLATE_ID + " It shows its logo and colour and starts with its free blocks and footer note unless "
        "it sends its own. Leave it out for the template used for new documents.",
        json_schema_extra=A_TEMPLATE,
        examples=[EXAMPLE_TEMPLATE_ID],
    ),
]
#: The free blocks of a new quote or manual invoice: its own, or left out, its template's.
StartingBlocks = Annotated[
    Blocks | None, Field(max_length=MAX_BLOCKS, description=BLOCKS + " Leave it out for its template's.")
]
#: The template whose look a quote or an invoice shows, as they read.
ShownTemplate = Annotated[
    TemplateLinkOut | None,
    Field(description="The template whose logo and colour it shows; none: the business's logo and the usual colour."),
]


class TemplateListIn(Schema):
    """The business's templates."""


class TemplateRefIn(Schema):
    template_id: UUID = Field(
        title=A_TEMPLATE_TITLE, description=TEMPLATE_ID, json_schema_extra=A_TEMPLATE, examples=[EXAMPLE_TEMPLATE_ID]
    )


class _TemplateFields(Schema):
    """What a template keeps besides its name; what is left out a new one takes by default and a change keeps."""

    color: Color | None = Field(
        None,
        title=gettext_noop("Template colour"),
        description=COLOR + " A new one without it takes the documents' colour.",
        examples=["#8b1e3f"],
    )
    is_default: bool | None = Field(
        None, description="True: new quotes and invoices start from it (no other does any more); false: not.",
        examples=[True]
    )
    blocks: Blocks | None = Field(
        None, max_length=MAX_BLOCKS, description=BLOCKS + " The blocks given replace the ones it had."
    )
    notes: _text(NOTES_MAX_LENGTH) | None = Field(
        None, description=NOTES, json_schema_extra=IN_OWN_WORDS,
        examples=["Thank you for trusting Restaurante La Brasa."]
    )


class TemplateCreateIn(_TemplateFields):
    """A new template."""

    name: Name = Field(description=NAME, json_schema_extra=IN_OWN_WORDS, examples=["Catering and events"])


class TemplateUpdateIn(_TemplateFields):
    """What changes of a template: only what is sent."""

    template_id: UUID = Field(
        title=A_TEMPLATE_TITLE, description=TEMPLATE_ID, json_schema_extra=A_TEMPLATE, examples=[EXAMPLE_TEMPLATE_ID]
    )
    name: Name | None = Field(
        None, description="Its new name, one of its own.", json_schema_extra=IN_OWN_WORDS,
        examples=["Catering and events"]
    )


class TemplateLogoIn(ImageUploadIn):
    template_id: UUID = Field(
        title=A_TEMPLATE_TITLE, description=TEMPLATE_ID, json_schema_extra=A_TEMPLATE, examples=[EXAMPLE_TEMPLATE_ID]
    )
    filename: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)] = Field(
        title=gettext_noop("File name"), description="The name of the image file.", examples=["logo-la-brasa.png"]
    )
    content_type: ImageType = Field(
        title=gettext_noop("File type"),
        description="image/jpeg, image/png or image/webp: from the chat, the one the name of the attached image ends in.",
        json_schema_extra={"choices_of": "invoice.image_type"},
        examples=["image/png"],
    )
    data_base64: str = Field(
        max_length=IMAGE_BASE64_MAX,
        title=gettext_noop("Logo"),
        description="The image in base64, 5 MB at most; from the chat, the name of the one the person attached.",
        json_schema_extra=AN_ATTACHED_FILE,
        examples=["iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg=="],
    )


class TemplateRowOut(Schema):
    id: UUID = Field(description="Id of the template.")
    name: str = Field(description="Its name.", examples=["Catering and events"])
    is_default: bool = Field(description="Whether new quotes and invoices start from it.")
    color: str = Field(description=COLOR, examples=["#8b1e3f"])
    logo_url: str = Field(description=LOGO_URL)
    own_logo: bool = Field(description="Whether the logo is its own and not the business's.")


class TemplateOut(TemplateRowOut):
    blocks: list[BlockOut] = Field(description="The free blocks new documents start with, in their order.")
    notes: str = Field(description=NOTES)


class TemplateListOut(Schema):
    templates: list[TemplateRowOut] = Field(description="The business's templates, by name.")


class TemplateDeletedOut(Schema):
    id: UUID = Field(description="Id of the template deleted.")
    name: str = Field(description="Its name.")
