"""Schemas of «Report a problem» (``base.support.report``)."""

from django.utils.translation import gettext_noop
from ninja import Schema
from pydantic import Field


class SupportReportIn(Schema):
    """What the person writes to erplora.com's support from «Report a problem», with the limits of erplora.com's own
    form for it; the account, the business and the browser go with it on their own."""

    subject: str = Field(
        max_length=150,
        title=gettext_noop("Report subject"),
        description="The problem, in a few words.",
        examples=["No sale el ticket por la impresora"],
    )
    description: str = Field(
        max_length=5000,
        title=gettext_noop("What happened?"),
        description="What happened, in the person's words.",
        examples=["Al cobrar la mesa 4 el ticket no se imprime, aunque la impresora está encendida."],
    )
    page: str | None = Field(
        default=None,
        max_length=500,
        title=gettext_noop("Screen"),
        description="The screen the person was on.",
        examples=["/sale/pos"],
    )


class SupportReportOut(Schema):
    reply_to: str = Field(
        min_length=1, description="Where support answers: the account's email.", examples=["manolo@barmanolo.es"]
    )
