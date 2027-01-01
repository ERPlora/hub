"""Schemas of the download of a list (``base.list.export``). A read, so served by GET: the list's params and the table's
columns travel in the query, each as JSON."""

from typing import Annotated, Any, Literal

from live.ninja import field_message
from ninja import Field, Schema
from pydantic import PrivateAttr, TypeAdapter, ValidationError, model_validator
from pydantic_core import InitErrorDetails, PydanticCustomError

Format = Literal["xlsx", "pdf", "csv"]


class ListColumnIn(Schema):
    key: str = Field(
        min_length=1,
        max_length=100,
        description="The field of a row the column shows; a dotted path reaches a field inside it («customer.name»).",
        examples=["customer.name"],
    )
    label: str = Field(max_length=120, description="Its header, as the table shows it.", examples=["Cliente"])
    options: dict[str, str] = Field(
        default_factory=dict,
        description="The words the table shows for each value the column holds, by value («paid» → «Paid»); those of an "
        "empty one, by an empty text.",
        examples=[{"paid": "Pagada", "open": "Abierta"}],
    )


PARAMS = TypeAdapter(dict[str, Any])
COLUMNS = TypeAdapter(Annotated[list[ListColumnIn], Field(min_length=1, max_length=100)])


class ListExportIn(Schema):
    operation: str = Field(
        "", max_length=100, description="The list's read, by its name («sale.sale.list»).", examples=["sale.sale.list"]
    )
    params: str = Field(
        "{}",
        max_length=10_000,
        description="Its filters, its search and its order as the list takes them, as a JSON object; its pages are the "
        "download's own.",
        examples=['{"date_from": "2026-12-01", "date_to": "2026-12-31"}'],
    )
    format: Format = Field(description="Excel (xlsx), PDF or CSV.", examples=["xlsx"])
    title: str = Field(
        "", max_length=120, description="The list's name: the file's and its heading's.", examples=["Ventas de diciembre"]
    )
    columns: str = Field(
        "[]",
        max_length=20_000,
        description="The table's columns, in its order, as a JSON list of {key, label, options}.",
        examples=['[{"key": "number", "label": "Número"}, {"key": "total", "label": "Total"}]'],
    )
    shown: list[str] = Field(
        default_factory=list,
        max_length=12,
        description="Each filter set, as the list shows it («Payment: Card»), for the heading of a PDF.",
        examples=[["Pago: Tarjeta"]],
    )
    _params: dict[str, Any] = PrivateAttr(default_factory=dict)
    _columns: list[ListColumnIn] = PrivateAttr(default_factory=list)

    @model_validator(mode="after")
    def _its_json(self):
        errors: list[InitErrorDetails] = []
        for name, adapter in (("params", PARAMS), ("columns", COLUMNS)):
            try:
                setattr(self, f"_{name}", adapter.validate_json(getattr(self, name)))
            except ValidationError as invalid:
                reason = field_message(invalid.errors()[0])
                errors.append({"type": PydanticCustomError("invalid_json", reason), "loc": (name,), "input": getattr(self, name)})
        if errors:
            raise ValidationError.from_exception_data("ListExportIn", errors)
        return self

    @property
    def asked_params(self) -> dict[str, Any]:
        return self._params

    @property
    def asked_columns(self) -> list[ListColumnIn]:
        return self._columns


class ListExportOut(Schema):
    filename: str = Field(
        description="The file's name: the list's title and the day.", examples=["Ventas de diciembre-2027-01-01.xlsx"]
    )
    content_type: str = Field(
        description="The file's type: an Excel, a PDF or a CSV.",
        examples=["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
    )
    rows: int | None = Field(
        description="How many rows of the list it holds; none when its app's own export says not.", examples=[312]
    )
    content_base64: str = Field(description="The file, in base64.")
