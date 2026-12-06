"""Schemas of what a manual invoice will be before it is issued: the card of the assistant reads it before the yes."""

import datetime as dt

from django.utils.translation import gettext_noop
from ninja import Field, Schema

from apps.invoice.schemas.fields import NEXT_NUMBER
from apps.invoice.schemas.invoices import ManualIssueIn, ManualLines

MONEY = {"money": True}


class InvoiceCreatePreviewIn(ManualIssueIn):
    """The data of a manual invoice its figures depend on: its series, its dates, its withholding and its rows."""

    lines: ManualLines


class InvoiceCreatePreviewOut(Schema):
    """The invoice that issuing those data would give now, with the figures issuing computes. Its data are named as the
    Invoicing screens name them."""

    next_number: str = Field(
        title=NEXT_NUMBER,
        description="The number it would carry if issued now, in its series (the one said, else the year's default, "
        "else FACT). NOT reserved: another invoice issued before it takes it.",
    )
    issue_date: dt.date = Field(description="Its date: the one said, else today.")
    base_amount: int = Field(title=gettext_noop("Tax base"), description="Its taxable base, in cents.", json_schema_extra=MONEY)
    tax_amount: int = Field(title=gettext_noop("Tax"), description="Its tax, closed once per rate, in cents.", json_schema_extra=MONEY)
    total_amount: int = Field(description="Its total, base and tax, in cents.", json_schema_extra=MONEY)
    withholding_amount: int | None = Field(
        description="The IRPF the customer withholds, in cents; none without a withholding.", json_schema_extra=MONEY
    )
    payable_amount: int | None = Field(
        title=gettext_noop("Amount due"),
        description="What is collected: the total without what is withheld, in cents; none without a withholding.",
        json_schema_extra=MONEY,
    )
