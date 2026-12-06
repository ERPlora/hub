"""The logo of the page's top bar: the business's own, uploaded once in Settings › Business (``base.business_logo``),
the same the booking page and the receipts carry.

A site that had a logo of its own before the bar took the business's keeps showing it while the business has none: the
draft's in ``Site.former_logo``, the publication's under ``former_logo`` of ``Site.published_content``.
"""

from typing import Literal, NamedTuple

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
