"""What Invoicing reads of a sale to issue its document (``sale.sale.invoice_source``)."""

from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from ninja import Field, Schema

from apps.sale.schemas.checkout import FiscalStatus
from apps.sale.schemas.fields import DocumentType

MONEY = {"money": True}


class InvoiceSourceLineOut(Schema):
    id: UUID = Field(description="The sale line's id.")
    name: str = Field(description="Its name, as charged.")
    quantity: Decimal = Field(description="Quantity charged.")
    net_amount: int = Field(description="Base in cents.", json_schema_extra=MONEY)
    tax_amount: int = Field(description="Tax in cents.", json_schema_extra=MONEY)
    line_total: int = Field(description="Total in cents.", json_schema_extra=MONEY)
    undiscounted: int = Field(
        description="What it was worth at its own price before any discount, in cents and in the sale's price mode "
        "(with or without VAT); 0 for a comp or a line a voucher pays.",
        json_schema_extra=MONEY,
    )
    tax_category_key: str = Field(description="Tax category.")
    tax_rate: Decimal = Field(description="Rate charged, in %.")
    tax_country_code: str = Field(description="Country of the territory it was charged in.")
    tax_region_code: str = Field(description="Region of that territory; empty = the whole country.")
    tax_rule_id: UUID | None = Field(description="Tax's rule it was charged with.")
    tax_components: list[dict] = Field(
        description="The rule's components over the line's base: rule_id, label, tax_type, rate_pct and tax."
    )
    product_id: UUID | None = Field(description="Inventory's product.")


class InvoiceSourceOut(Schema):
    id: UUID = Field(description="The sale's id.")
    number: str = Field(description="Its number, e.g. 20261014-0007.")
    business_day: date = Field(description="The business day it was charged on.")
    charged_at: datetime = Field(description="When it was charged.")
    currency: str = Field(description="Its currency.")
    tax_included: bool = Field(description="Whether its prices include VAT.")
    total: int = Field(description="Total charged, in cents.", json_schema_extra=MONEY)
    document_type: DocumentType = Field(description="ticket or invoice: the document it was charged as.")
    customer_id: UUID | None = Field(description="The customer's card it is linked to.")
    customer_name: str = Field(description="The customer's name it took.")
    invoice_status: FiscalStatus = Field(
        description="What Sales keeps of its document; empty while the charge that writes it is still running."
    )
    lines: list[InvoiceSourceLineOut] = Field(description="Its lines, in their order.")
