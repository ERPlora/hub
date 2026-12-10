"""Schemas of the printing settings (``printing.settings.*``)."""

from datetime import datetime
from uuid import UUID

from ninja import Field, Schema

from apps.printing.schemas.fields import Closed

class SettingsOut(Schema):
    print_receipt_on_sale: bool = Field(description="The receipt prints by itself when a sale is charged.")
    open_drawer_on_sale: bool = Field(description="The drawer opens with the receipt when a sale is charged.")
    print_logo: bool = Field(
        description="The receipts, table bills and invoices carry the business's logo, when it has one; never the "
        "kitchen orders."
    )
    any_device_prints_receipts: bool = Field(
        description="Any device prints the bill and the receipt; false = only a device set up with an active receipt "
        "printer of its own: the others are refused them, and the kitchen order still prints."
    )
    receipt_copies: int = Field(description="Copies of each receipt, 1 to 3.")
    receipt_printer_id: UUID | None = Field(description="The printer of the receipts; none = the first active one.")
    kitchen_printer_id: UUID | None = Field(description="The printer of the kitchen; none = the first active one.")
    bar_printer_id: UUID | None = Field(description="The printer of the bar; none = the first active one.")
    label_printer_id: UUID | None = Field(description="The printer of the labels; none = the first active one.")
    updated_at: datetime | None = Field(description="When they were last saved; none = the factory values.")


class SettingsPatchIn(Closed):
    print_receipt_on_sale: bool | None = Field(None, description="Print the receipt by itself at checkout.")
    open_drawer_on_sale: bool | None = Field(None, description="Open the drawer with the receipt at checkout.")
    print_logo: bool | None = Field(
        None, description="Print the business's logo on the receipts, table bills and invoices."
    )
    any_device_prints_receipts: bool | None = Field(
        None, description="Let any device print the bill and the receipt; false = only a device set up with its own "
        "receipt printer."
    )
    receipt_copies: int | None = Field(None, ge=1, le=3, description="Copies of each receipt, 1 to 3.")
    receipt_printer: str | None = Field(
        None, max_length=100, description="The receipts' printer by its id or name; null = the first active one."
    )
    kitchen_printer: str | None = Field(
        None, max_length=100, description="The kitchen's printer by its id or name; null = the first active one."
    )
    bar_printer: str | None = Field(
        None, max_length=100, description="The bar's printer by its id or name; null = the first active one."
    )
    label_printer: str | None = Field(
        None, max_length=100, description="The labels' printer by its id or name; null = the first active one."
    )


class ChosenPrintersOut(Schema):
    receipt_printer_id: UUID | None = Field(description="The receipts' printer it would choose; none = not chosen.")
    kitchen_printer_id: UUID | None = Field(description="The kitchen's printer it would choose; none = not chosen.")
    bar_printer_id: UUID | None = Field(description="The bar's printer it would choose; none = not chosen.")
    label_printer_id: UUID | None = Field(description="The labels' printer it would choose; none = not chosen.")
