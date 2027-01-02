"""Schemas of the CSV import of products and categories, and of its report."""

from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import StringConstraints

from apps.inventory.schemas.fields import FILE_ROWS, MAX_BATCH, _text
from apps.tax.schemas.references import A_TAX_CATEGORY
from base.allergens import AllergensCellIn
from base.schemas.custom_fields import CustomFieldValueIn
from base.sensitive import COSTS

ImportStatus = Literal["ready", "created", "skipped", "failed"]

#: A raw CSV cell, as typed in the file.
Cell = _text(500)


class ProductImportRowIn(AllergensCellIn):
    """One row of a CSV, its columns already mapped to our fields, each cell as written in the file."""

    line: int = Field(ge=1, description="Line of the file, for the report.", examples=[2])
    name: Cell = Field("", description="Name cell.", examples=["Croissant"])
    sku: Cell = Field("", description="SKU cell.", examples=["10007"])
    price: Cell = Field(
        "",
        description="Price cell, as written (2,20 · 1.234,56 · 2.20 €), in the business's currency.",
        examples=["2,20"],
    )
    cost: Cell = Field(
        "",
        description="Cost cell, as written, in the business's currency; only whoever sees the costs sends one.",
        json_schema_extra=COSTS,
        examples=["0,45"],
    )
    stock: Cell = Field("", description="Stock cell, as written.", examples=["30"])
    low_stock_threshold: Cell = Field(
        "",
        description="Threshold cell, as written; empty takes the business's default.",
        examples=["6"],
    )
    ean13: Cell = Field("", description="EAN-13 cell.", examples=["8412345678905"])
    description: Annotated[str, StringConstraints(max_length=2000)] = Field(
        "", description="Description cell."
    )
    unit: Cell = Field(
        "", description="Unit cell (ud, kg, g, t, l, ml, min, h); empty = ud."
    )
    product_type: Cell = Field("", description="Type cell: physical, or service (never has stock); empty = physical.")
    price_quantity: Cell = Field(
        "", description="Cell of the quantity the price is per (100 for 'per 100 g'), as written; empty = 1."
    )
    pricing_unit: Cell = Field(
        "", description="Cell of the unit the price refers to, of the same kind as the product's; empty = the product's unit."
    )
    tax_category_key: Cell = Field(
        "",
        title=gettext_noop("Tax category"),
        description="Key of the tax category chosen for this row's fiscal text.",
        json_schema_extra=A_TAX_CATEGORY,
        examples=["restaurant.food"],
    )
    field_values: list[CustomFieldValueIn] = Field(
        [],
        max_length=200,
        title=gettext_noop("Custom fields"),
        description="What the row says of the custom fields; no required one is asked for.",
    )


class ProductImportIn(Schema):
    rows: list[ProductImportRowIn] = Field(
        min_length=1,
        max_length=MAX_BATCH,
        title=FILE_ROWS,
        description="The rows, at most 100 per call.",
        examples=[
            [
                {"line": 2, "name": "Croissant", "price": "2,20", "tax_category_key": "restaurant.food"},
                {"line": 3, "name": "Zumo de naranja", "price": "3,50", "tax_category_key": "restaurant.drink"},
            ]
        ],
    )
    dry_run: bool = Field(
        False,
        title=gettext_noop("Check only"),
        description="True rehearses: every row is checked and reported, nothing is created.",
        examples=[True],
    )


class CategoryImportRowIn(Schema):
    line: int = Field(ge=1, description="Line of the file, for the report.", examples=[2])
    name: Cell = Field("", description="Name cell.", examples=["Vinos"])
    slug: Cell = Field("", description="Slug cell; empty = made from the name.", examples=["vinos"])
    tax_category_key: Cell = Field(
        "", title=gettext_noop("Tax category"),
        description="Fiscal text of the file: a tax category's key, name or learned alias.",
        json_schema_extra=A_TAX_CATEGORY,
        examples=["wine"],
    )


class CategoryImportIn(Schema):
    rows: list[CategoryImportRowIn] = Field(
        min_length=1,
        max_length=MAX_BATCH,
        title=FILE_ROWS,
        description="The rows, at most 100 per call.",
        examples=[[{"line": 2, "name": "Vinos", "tax_category_key": "wine"}, {"line": 3, "name": "Postres"}]],
    )


class ImportRowOut(Schema):
    line: int = Field(description="Line of the file.")
    key: str = Field(description="The row's SKU (products) or name (categories).")
    status: ImportStatus = Field(
        description="ready (rehearsal), created, skipped (already existed) or failed.",
        json_schema_extra={"choices_of": "import_row_status"},
    )
    id: UUID | None = Field(None, description="The id of what it created.")
    reason: str = Field("", description="Why it failed.")


class ImportReportOut(Schema):
    dry_run: bool = Field(description="True: a rehearsal, nothing was created.")
    total: int = Field(description="Rows.")
    ready: int = Field(description="Rows that would be created (rehearsal).")
    created: int = Field(description="Rows created.")
    skipped: int = Field(description="Rows skipped because they already existed.")
    failed: int = Field(description="Rows that failed.")
    rows: list[ImportRowOut] = Field(description="Each row with its outcome.")
