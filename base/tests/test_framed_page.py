"""A whole page the server makes for a frame of the Hub's own screens (an invoice's A4, the tables' QR cards): HTML that
only the Hub may frame, never cached, that loads nothing but what it carries and runs nothing."""

from types import SimpleNamespace

from base.framed_page import PAGE_POLICY, PAGE_RESPONSE, framed_page


def test_the_page_goes_out_as_html_framed_only_by_the_hub_and_never_cached():
    response = framed_page(SimpleNamespace(html="<!doctype html><p>Table 4</p>"))
    assert (response["Content-Type"], response.content) == ("text/html; charset=utf-8", b"<!doctype html><p>Table 4</p>")
    assert (response["X-Frame-Options"], response["Cache-Control"]) == ("SAMEORIGIN", "no-store")
    assert response._csp_config is PAGE_POLICY


def test_the_page_loads_only_its_own_styles_and_images_and_runs_nothing():
    assert {directive: [str(source) for source in sources] for directive, sources in PAGE_POLICY.items()} == {
        "default-src": ["'none'"],
        "style-src": ["'unsafe-inline'"],
        "img-src": ["data:"],
        "base-uri": ["'none'"],
        "form-action": ["'none'"],
        "frame-ancestors": ["'self'"],
    }


def test_the_api_s_description_says_the_route_answers_a_page():
    assert list(PAGE_RESPONSE["responses"][200]["content"]) == ["text/html"]
