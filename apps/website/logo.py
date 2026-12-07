"""The logo of the page's top bar: the business's own, uploaded once in Settings › Business (``base.business_logo``),
the same the booking page and the receipts carry.

A site that had a logo of its own before the bar took the business's keeps showing it until the business uploads its
own: the draft's in ``Site.former_logo``, the publication's under ``former_logo`` of ``Site.published_content``. The
upload makes the site drop both for good (``website.site.forget_former_logo``, ``events.REACTIONS``), so removing the
business's logo never brings the old one back.
"""

from typing import Literal, NamedTuple

from ninja import Field, Schema

LogoFrom = Literal["business", "site", "none"]


class HeaderLogo(NamedTuple):
    url: str
    source: LogoFrom


def header_logo(business_logo: str, former_logo: dict | None) -> HeaderLogo:
    """What the bar shows: ``business_logo`` (its address, empty without one), else the site's logo of before."""
    if business_logo:
        return HeaderLogo(business_logo, "business")
    former = (former_logo or {}).get("url", "")
    return HeaderLogo(former, "site") if former else HeaderLogo("", "none")


class LogoChangedIn(Schema):
    """The payload of ``base.business.logo_changed``."""

    logo: str = Field(description="The business's logo file; empty once removed.")


class FormerLogoOut(Schema):
    forgotten: bool = Field(description="Whether the site had a logo of its own, now dropped.")
