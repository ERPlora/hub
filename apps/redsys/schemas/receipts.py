"""The receipt of an online payment: the sale's document a device prints, and printing it."""

from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema

from apps.redsys.schemas.listing import A_PAYMENT
from apps.redsys.schemas.payments import EXAMPLE_PAYMENT_ID, In
from apps.sale.schemas.sales import LetterheadOut, SaleOut


class ReceiptRecordOut(Schema):
    qr_url: str = Field(description="The AEAT's link to check the ticket, which its QR holds.")
    qr_svg: str = Field(description="Its QR as an SVG data URI.")
    csv: str = Field(description="The AEAT's CSV once it accepted the record; empty before.")


class ReceiptSettingsOut(Schema):
    receipt_footer: str = Field(description="The footer the business wrote in Sales' settings, printed at its end.")


class ReceiptOut(Schema):
    id: UUID = Field(description="The online payment.")
    duplicate: bool = Field(description="Whether it prints as «DUPLICATE»: once its receipt came out, never before.")
    sale: SaleOut = Field(description="The sale that charged it, as its paper prints it.")
    letterhead: LetterheadOut = Field(description="The business on its paper.")
    settings: ReceiptSettingsOut = Field(description="What Sales' settings print on it.")
    record: ReceiptRecordOut | None = Field(
        description="VeriFactu's record of its fiscal document, whose QR the paper carries; none without VeriFactu or "
        "before VeriFactu sealed it."
    )


class PrintIn(In):
    id: UUID = Field(
        title=gettext_noop("Card payment"),
        description="The online payment, as redsys.payment.list gives it.",
        json_schema_extra=A_PAYMENT,
        examples=[EXAMPLE_PAYMENT_ID],
    )
    on_device: bool = Field(
        False,
        title=gettext_noop("Printed on this device"),
        description="The device printed its document itself, as no receipt printer takes it: only noted.",
        examples=[False],
    )

