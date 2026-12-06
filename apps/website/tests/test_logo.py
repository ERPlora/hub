"""The logo of the page's top bar: the business's own, or the one the site had before while the business has none."""

import uuid

from apps.website.logo import header_logo

BUSINESS = "/p/media/abc/logo/1f2e3d.png"
FORMER = {"id": str(uuid.uuid4()), "url": "/p/media/abc/website/img/9a8b7c.png"}


def test_the_business_logo_is_the_one_the_bar_shows():
    assert header_logo(BUSINESS, FORMER) == (BUSINESS, "business")
    assert header_logo(BUSINESS, None) == (BUSINESS, "business")


def test_while_the_business_has_none_the_bar_keeps_the_logo_the_site_had():
    assert header_logo("", FORMER) == (FORMER["url"], "site")


def test_with_neither_the_bar_has_no_logo():
    assert header_logo("", None) == ("", "none")
    assert header_logo("", {}) == ("", "none")
    assert header_logo("", {"id": FORMER["id"], "url": ""}) == ("", "none")
