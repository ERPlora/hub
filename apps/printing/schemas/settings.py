"""Schemas of the printing settings (``printing.settings.*``)."""

from datetime import datetime
from uuid import UUID

from ninja import Field, Schema

from apps.printing.schemas.fields import PRINTER_ID_EXAMPLE, Closed
from base.schemas.assistant import names


def _chosen_said(field: str) -> dict:
    """The mark of the printer of a function said by words: the card names the one the change will choose."""
    return names("printing.settings.check", by=field, name=(f"{field}_name",), as_said=True)


class SettingsOut(Schema):
    print_receipt_on_sale: bool = Field(
        description="The receipt prints by itself when a sale is charged.", examples=[True]
    )
    open_drawer_on_sale: bool = Field(description="The drawer opens with the receipt when a sale is charged.")
    print_logo: bool = Field(
        description="The receipts, table bills and invoices carry the business's logo, when it has one; never the "
        "kitchen orders."
    )
    any_device_prints_receipts: bool = Field(
        description="Any device prints the bill and the receipt; false = only a device set up with an active receipt "
        "printer of its own: the others are refused them, and the kitchen order still prints."
    )
    receipt_copies: int = Field(description="Copies of each receipt, 1 to 3.", examples=[1])
    receipt_printer_id: UUID | None = Field(
        description="The printer of the receipts; none = the first active one.", examples=[PRINTER_ID_EXAMPLE]
    )
    kitchen_printer_id: UUID | None = Field(description="The printer of the kitchen; none = the first active one.")
    bar_printer_id: UUID | None = Field(description="The printer of the bar; none = the first active one.")
    label_printer_id: UUID | None = Field(description="The printer of the labels; none = the first active one.")
    updated_at: datetime | None = Field(
        description="When they were last saved (ISO 8601, in UTC); none = the factory values.",
        examples=["2026-11-14T08:30:12.345Z"],
    )


class SettingsPatchIn(Closed):
    print_receipt_on_sale: bool | None = Field(
        None, description="Print the receipt by itself at checkout.", examples=[True]
    )
    open_drawer_on_sale: bool | None = Field(
        None, description="Open the drawer with the receipt at checkout.", examples=[True]
    )
    print_logo: bool | None = Field(
        None, description="Print the business's logo on the receipts, table bills and invoices.", examples=[False]
    )
    any_device_prints_receipts: bool | None = Field(
        None, description="Let any device print the bill and the receipt; false = only a device set up with its own "
        "receipt printer.",
        examples=[False],
    )
    receipt_copies: int | None = Field(None, ge=1, le=3, description="Copies of each receipt, 1 to 3.", examples=[2])
    receipt_printer: str | None = Field(
        None,
        max_length=100,
        description="The receipts' printer by its id or name; null = the first active one.",
        examples=["Till"],
        json_schema_extra=_chosen_said("receipt_printer"),
    )
    kitchen_printer: str | None = Field(
        None,
        max_length=100,
        description="The kitchen's printer by its id or name; null = the first active one.",
        examples=["Kitchen 2"],
        json_schema_extra=_chosen_said("kitchen_printer"),
    )
    bar_printer: str | None = Field(
        None,
        max_length=100,
        description="The bar's printer by its id or name; null = the first active one.",
        examples=["Bar"],
        json_schema_extra=_chosen_said("bar_printer"),
    )
    label_printer: str | None = Field(
        None,
        max_length=100,
        description="The labels' printer by its id or name; null = the first active one.",
        examples=["Labels"],
        json_schema_extra=_chosen_said("label_printer"),
    )


class ChosenPrintersOut(Schema):
    receipt_printer_id: UUID | None = Field(description="The receipts' printer it would choose; none = not chosen.")
    kitchen_printer_id: UUID | None = Field(description="The kitchen's printer it would choose; none = not chosen.")
    bar_printer_id: UUID | None = Field(description="The bar's printer it would choose; none = not chosen.")
    label_printer_id: UUID | None = Field(description="The labels' printer it would choose; none = not chosen.")
    receipt_printer_name: str | None = Field(description="The receipts' printer's name; none = not chosen.")
    kitchen_printer_name: str | None = Field(description="The kitchen's printer's name; none = not chosen.")
    bar_printer_name: str | None = Field(description="The bar's printer's name; none = not chosen.")
    label_printer_name: str | None = Field(description="The labels' printer's name; none = not chosen.")
