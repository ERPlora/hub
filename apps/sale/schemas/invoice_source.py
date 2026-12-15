"""What Invoicing reads of a sale to issue its document (``sale.sale.invoice_source``) and of a refund to issue its
rectifying invoice (``sale.refund.invoice_source``)."""

from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from ninja import Field, Schema

from apps.sale.schemas.checkout import FiscalStatus
from apps.sale.schemas.fields import DocumentType, SaleStatus

MONEY = {"money": True}


class ChargedLineOut(Schema):
    id: UUID = Field(description="The sale line's id.")
    name: str = Field(description="Its name, as charged.")
    quantity: Decimal = Field(description="Quantity charged.")
    unit: str = Field(description="The unit it is counted in: «kg», «g»; «ud» for units.")
    line_total: int = Field(description="Total in cents.", json_schema_extra=MONEY)
    tax_category_key: str = Field(description="Tax category.")
    tax_rate: Decimal = Field(description="Rate charged, in %.")
    tax_country_code: str = Field(description="Country of the territory it was charged in.")
    tax_region_code: str = Field(description="Region of that territory; empty = the whole country.")
    tax_rule_id: UUID | None = Field(description="Tax's rule it was charged with.")
    tax_components: list[dict] = Field(
        description="The rule's components over the line's base: rule_id, label, tax_type, rate_pct and tax."
    )


class InvoiceSourceLineOut(ChargedLineOut):
    net_amount: int = Field(description="Base in cents.", json_schema_extra=MONEY)
    tax_amount: int = Field(description="Tax in cents.", json_schema_extra=MONEY)
    undiscounted: int = Field(
        description="What it was worth at its own price before any discount, in cents and in the sale's price mode "
        "(with or without VAT); 0 for a comp or a line a voucher pays.",
        json_schema_extra=MONEY,
    )
    product_id: UUID | None = Field(description="Inventory's product.")
    service_id: UUID | None = Field(description="Services' service.")


class InvoiceSourceOut(Schema):
    id: UUID = Field(description="The sale's id.")
    number: str = Field(description="Its number, e.g. 20261014-0007.")
    business_day: date = Field(description="The business day it was charged on.")
    charged_at: datetime = Field(description="When it was charged.")
    charged_by: str = Field(description="Who charged it, as the till keeps them.")
    staff_id: UUID | None = Field(description="The staff record it was attributed to; empty for no one.")
    currency: str = Field(description="Its currency.")
    tax_included: bool = Field(description="Whether its prices include VAT.")
    total: int = Field(description="Total charged, in cents.", json_schema_extra=MONEY)
    document_type: DocumentType = Field(description="ticket or invoice: the document it was charged as.")
    customer_id: UUID | None = Field(description="The customer's card it is linked to.")
    customer_name: str = Field(description="The customer's name it took.")
    invoice_status: FiscalStatus = Field(
        description="What Sales keeps of its document; empty while the charge that writes it is still running."
    )
    status: SaleStatus = Field(description="completed, voided or refunded.")
    voided_at: datetime | None = Field(description="When it was voided; empty while it is not.")
    void_reason: str = Field(description="Why it was voided.")
    void_invoice_status: FiscalStatus = Field(
        description="What Sales keeps of the rectifying invoice of its void; empty while the void that writes it is "
        "still running, or while it is not voided."
    )
    lines: list[InvoiceSourceLineOut] = Field(description="Its lines, in their order.")


class RefundSourceLineOut(Schema):
    quantity: Decimal = Field(description="How much of the line comes back.")
    sale_line: ChargedLineOut = Field(description="The line of the sale that comes back, as it was charged.")


class RefundInvoiceSourceOut(Schema):
    id: UUID = Field(description="The refund's id.")
    reason: str = Field(description="Why the money went back.")
    created_at: datetime = Field(description="When it was refunded.")
    total: int = Field(description="Refunded, in cents.", json_schema_extra=MONEY)
    invoice_status: FiscalStatus = Field(
        description="What Sales keeps of its rectifying invoice; empty while the refund that writes it is still "
        "running."
    )
    sale_id: UUID = Field(description="The sale it gives back.")
    sale_number: str = Field(description="That sale's number, e.g. 20261014-0007.")
    sale_total: int = Field(description="That sale's total charged, in cents.", json_schema_extra=MONEY)
    returned_until_now: int = Field(
        description="What the sale's refunds gave back up to this one, this one included, in cents.",
        json_schema_extra=MONEY,
    )
    lines: list[RefundSourceLineOut] = Field(description="What comes back, in the order of the sale's lines.")
