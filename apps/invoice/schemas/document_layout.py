"""Schemas of what a quote and a manual invoice say besides their figures: the kind of each row of their table, the free
blocks around it and the person they are for the attention of. A section or a note is only its text; a quote or an
invoice has at least one item."""

from typing import Annotated, Any, ClassVar, Literal

from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import AfterValidator, ValidationError, model_validator
from pydantic_core import InitErrorDetails, PydanticCustomError

from apps.invoice.document_layout import ITEM, LINES, SECTION
from apps.invoice.models_layout import ATTENTION_MAX_LENGTH
from apps.invoice.schemas.fields import _text
from base.schemas.assistant import IN_OWN_WORDS

SECTION_TITLE = _("Write the section's title.")
NOTE_TEXT = _("Write the note's text.")
ONLY_TEXT = _("A section or a note carries only its text.")
AN_ITEM = _("Add at least one item.")
BLOCK_TEXT = _("Write the block's text.")
ONE_TABLE = _("The lines and totals go in one place only.")
BLOCKS_MAX = 30

RowKindCode = Literal["item", "section", "note"]
BlockKindCode = Literal["text", "annex", "lines"]
ROW_KIND = (
    "item (by default): a line with its quantity, price and tax. section: a title that groups the items below it up to "
    "the next section and closes with their subtotal. note: a line of text without any amount. A section or a note "
    "carries only its description."
)
ATTENTION = "The person the document is for the attention of, printed under the customer's name, such as «Technical director»."
BLOCKS = (
    "The free blocks, in their order around the table: texts with a title and annexes, and one lines block where the "
    "table and the totals go (without it, they go first). An empty list leaves only the table."
)
AttentionText = _text(ATTENTION_MAX_LENGTH)


def _refused(model: str, errors: list[tuple[str, str, Any]]) -> ValidationError:
    """A 422 of each field of ``errors`` (``(field, message, value)``; no message: the field is missing)."""
    details = [
        InitErrorDetails(
            type=PydanticCustomError("value_error", message) if message else "missing", loc=(field,), input=value
        )
        for field, message, value in errors
    ]
    return ValidationError.from_exception_data(model, details)


def _missing(value: Any) -> bool:
    return value is None or value == ""


class RowKindIn(Schema):
    """A row of a document's table: an item needs its ``ITEM_NEEDS``; a section or a note carries none of its
    ``FIGURES``."""

    kind: RowKindCode = Field("item", description=ROW_KIND)

    ITEM_NEEDS: ClassVar[tuple[str, ...]] = ()
    FIGURES: ClassVar[tuple[str, ...]] = ()

    @model_validator(mode="after")
    def _as_its_kind(self):
        if self.kind == ITEM:
            needs = ("description", *self.ITEM_NEEDS)
            errors = [(name, "", None) for name in needs if _missing(getattr(self, name))]
        else:
            errors = [(name, str(ONLY_TEXT), getattr(self, name)) for name in self.FIGURES if getattr(self, name) is not None]
            if not self.description:
                empty = SECTION_TITLE if self.kind == SECTION else NOTE_TEXT
                errors.append(("description", str(empty), self.description))
        if errors:
            raise _refused(type(self).__name__, errors)
        return self


def with_an_item(rows: list) -> list:
    if not any(row.kind == ITEM for row in rows):
        raise PydanticCustomError("value_error", str(AN_ITEM))
    return rows


class BlockIn(Schema):
    kind: BlockKindCode = Field(
        description="text: a text with a title (the scope, what is not included, the conditions). annex: a text with a "
        "title that starts on a new page. lines: where the table of lines and the totals go.",
        json_schema_extra={"choices_of": "block_kind"},
    )
    title: _text(120) = Field("", description="Its title; none for lines.", json_schema_extra=IN_OWN_WORDS)
    body: _text(10000) = Field(
        "",
        description="Its text, without format: line breaks are kept and a list is a dash at the start of each line; "
        "none for lines.",
        json_schema_extra=IN_OWN_WORDS,
    )

    @model_validator(mode="after")
    def _with_its_text(self):
        if self.kind == LINES:
            self.title = self.body = ""
        elif not self.body:
            raise _refused(type(self).__name__, [("body", str(BLOCK_TEXT), self.body)])
        return self


def _placed(blocks: list[BlockIn]) -> list[BlockIn]:
    """The blocks with the table in one place: first when none says where, and none at all without another block."""
    tables = sum(block.kind == LINES for block in blocks)
    if tables > 1:
        raise PydanticCustomError("value_error", str(ONE_TABLE))
    if tables == len(blocks):
        return []
    return blocks if tables else [BlockIn(kind=LINES), *blocks]


Blocks = Annotated[list[BlockIn], Field(max_length=BLOCKS_MAX), AfterValidator(_placed)]


class RowOut(Schema):
    """What every row of a document's table reads besides its own figures."""

    kind: RowKindCode
    subtotal: int | None = Field(
        description="A section's: the sum of the bases of its items; none for any other row.", json_schema_extra={"money": True}
    )


class BlockOut(Schema):
    position: int = Field(description="Its place among the blocks: 1, 2…")
    kind: BlockKindCode = Field(json_schema_extra={"choices_of": "block_kind"})
    title: str
    body: str


class DocumentLayoutOut(Schema):
    """What a quote or an invoice says besides its figures."""

    attention: str = Field(description=ATTENTION)
    blocks: list[BlockOut] = Field(description="The free blocks in their order; none, only the table.")
