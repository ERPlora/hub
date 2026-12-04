"""What a calculation gives back, read into pieces with a type: a sentence, a figure (an amount, a number or a
percentage), a table, a line, bar or bar-list chart (what ``LineChart``, ``BarChart``, ``BarList`` and ``StatCard`` of
``@erplora/ui`` paint), a PNG image and a file. What is not one of them, or not well formed, is refused saying what and
where, for the code to be corrected: the result comes from code nobody of ours wrote."""

import base64
import binascii
import json
from typing import Annotated, Literal

from ninja import Schema
from pydantic import Field, StrictBool, StrictInt, StrictStr, ValidationError, field_validator, model_validator

#: The rows a table shows; past them it says it was cut.
MAX_TABLE_ROWS = 10_000
#: A chart's series at most, as many as the data colours.
MAX_SERIES = 6
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"

Value = Annotated[float, Field(strict=True, allow_inf_nan=False)] | None
Cell = StrictStr | StrictInt | Annotated[float, Field(strict=True, allow_inf_nan=False)] | StrictBool | None
Format = Literal["money", "number", "percent"]


class InvalidResult(ValueError):
    """What came back is no result the Hub paints: the code is to be corrected."""


def _decoded(text: str) -> bytes:
    try:
        return base64.b64decode(text, validate=True)
    except binascii.Error:
        raise ValueError("it is not base64") from None


class Sentence(Schema):
    kind: Literal["sentence"]
    text: StrictStr


class Number(Schema):
    kind: Literal["number"]
    label: StrictStr
    value: Value
    format: Format = "number"


class Table(Schema):
    kind: Literal["table"]
    columns: list[StrictStr]
    rows: list[list[Cell]]
    #: How many rows the code gave, and whether only the first ones are kept.
    total_rows: int = 0
    truncated: bool = False

    @model_validator(mode="after")
    def rectangular_and_cut(self) -> "Table":
        for number, row in enumerate(self.rows):
            if len(row) != len(self.columns):
                raise ValueError(f"row {number} has {len(row)} values for {len(self.columns)} columns")
        self.total_rows, self.truncated = len(self.rows), len(self.rows) > MAX_TABLE_ROWS
        self.rows = self.rows[:MAX_TABLE_ROWS]
        return self


class Series(Schema):
    label: StrictStr
    values: list[Value]


class Chart(Schema):
    kind: Literal["line", "bar"]
    labels: list[StrictStr]
    series: list[Series] = Field(min_length=1, max_length=MAX_SERIES)
    description: StrictStr
    format: Format = "number"

    @model_validator(mode="after")
    def one_value_per_label(self) -> "Chart":
        for series in self.series:
            if len(series.values) != len(self.labels):
                given, wanted = len(series.values), len(self.labels)
                raise ValueError(f"series {series.label!r} has {given} values for {wanted} labels")
        return self


class BarItem(Schema):
    label: StrictStr
    value: Value


class BarList(Schema):
    kind: Literal["bar_list"]
    items: list[BarItem]
    description: StrictStr = ""
    format: Format = "number"


class Image(Schema):
    kind: Literal["image"]
    png: StrictStr
    description: StrictStr

    @field_validator("png")
    @classmethod
    def is_png(cls, png: str) -> str:
        try:
            decoded = _decoded(png)
        except ValueError:
            decoded = b""
        if not decoded.startswith(PNG_SIGNATURE):
            raise ValueError("an image is a PNG, in base64")
        return png


class File(Schema):
    kind: Literal["file"]
    name: StrictStr = Field(min_length=1)
    mime: StrictStr = Field(min_length=1)
    content: StrictStr

    @field_validator("content")
    @classmethod
    def is_base64(cls, content: str) -> str:
        _decoded(content)
        return content


Piece = Annotated[Sentence | Number | Table | Chart | BarList | Image | File, Field(discriminator="kind")]


class Result(Schema):
    pieces: list[Piece]
    #: What the code raised, with its traceback: then it gave no pieces.
    error: StrictStr | None


def read(raw: bytes) -> Result:
    """The result in ``raw`` (``result.json``), or :class:`InvalidResult` saying what is wrong and where."""
    try:
        document = json.loads(raw)
    except ValueError as error:
        raise InvalidResult(f"The result is not JSON: {error}") from None
    if not isinstance(document, dict) or "pieces" not in document:
        raise InvalidResult("The result is not an object with its pieces.")
    if document.get("error") is not None:
        document = {**document, "pieces": []}
    try:
        return Result.model_validate(document)
    except ValidationError as error:
        problems = "; ".join(_problem(problem, document) for problem in error.errors(include_url=False))
        raise InvalidResult(f"The pieces cannot be painted: {problems}") from None


def _problem(problem: dict, document: dict) -> str:
    """One problem, said with the piece it is in: its number and its kind."""
    where = problem["loc"]
    if len(where) >= 2 and where[0] == "pieces" and isinstance(where[1], int):
        piece = document["pieces"][where[1]]
        kind = piece.get("kind") if isinstance(piece, dict) else None
        inner = ".".join(str(part) for part in where[3:])
        return f"piece {where[1]} ({kind}){' ' + inner if inner else ''}: {problem['msg']}"
    return f"{'.'.join(str(part) for part in where)}: {problem['msg']}"
