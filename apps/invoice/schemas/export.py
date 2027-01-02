"""Schemas of the files of the issued invoices (INVOICE-F24): the accountant's Excel, and the rows of the others."""

from ninja import Field, Schema

from apps.invoice.schemas.fields import Page
from apps.invoice.schemas.invoices import InvoiceFiltersIn, InvoiceRowOut
from base.schemas.assistant import A_HANDED_FILE


class InvoiceExportIn(InvoiceFiltersIn):
    """The invoices to put in the file: the list's search and filters."""

    as_income: bool = Field(
        False,
        description="Adds up as the income report: a full invoice that replaced a ticket never counts, even when its "
        "ticket was issued outside the dates asked. By default it adds up as the invoice list.",
        examples=[False],
    )


class InvoiceExportOut(Schema):
    filename: str = Field(description="The file's name.")
    content_type: str = Field(description="The file's type, an Excel workbook.")
    invoices: int = Field(description="How many invoices it holds.")
    content_base64: str = Field(
        description="The workbook, in base64: a row per invoice and tax rate.", json_schema_extra=A_HANDED_FILE
    )


class DownloadedRowOut(InvoiceRowOut):
    """A document of the list as its files hold it: without amounts when it repeats those of a ticket of the list."""

    base_amount: int | None = Field(json_schema_extra={"money": True})
    tax_amount: int | None = Field(json_schema_extra={"money": True})
    total_amount: int | None = Field(json_schema_extra={"money": True})
    replaces_number: str | None = Field(description="The number of the ticket it replaced; none if it replaced none.")


DownloadedPage = Page[DownloadedRowOut]
