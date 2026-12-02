"""Schemas of «Report a problem» (``base.support.report``)."""

from django.utils.translation import gettext_noop
from ninja import Schema
from pydantic import Field


class SupportReportIn(Schema):
    """What the person writes to erplora.com's support from «Report a problem», with the limits of erplora.com's own
    form for it; the account, the business and the browser go with it on their own."""

    subject: str = Field(max_length=150, title=gettext_noop("Report subject"))
    description: str = Field(max_length=5000, title=gettext_noop("What happened?"))
    #: The hub's screen the person was on, as the SPA's router knew it.
    page: str | None = Field(default=None, max_length=500, title=gettext_noop("Screen"))


class SupportReportOut(Schema):
    #: Where support answers: the account's email, as erplora.com says.
    reply_to: str = Field(min_length=1)
