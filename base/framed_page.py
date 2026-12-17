"""A whole page the server makes for a frame of the Hub's own screens (an invoice's A4, the tables' QR cards), served
as HTML: only the Hub frames it, it is never cached, it carries its styles and images in itself and it runs nothing."""

from django.http import HttpResponse
from django.utils.csp import CSP

PAGE_POLICY = {
    "default-src": [CSP.NONE],
    "style-src": [CSP.UNSAFE_INLINE],
    "img-src": ["data:"],
    "base-uri": [CSP.NONE],
    "form-action": [CSP.NONE],
    "frame-ancestors": [CSP.SELF],
}
#: What the API's description says such a route answers.
PAGE_RESPONSE = {
    "responses": {
        200: {
            "description": "A whole HTML page (text/html), for the frame of its screen.",
            "content": {"text/html": {"schema": {"type": "string"}}},
        }
    }
}


def framed_page(page) -> HttpResponse:
    """``page.html``, the answer of a page's operation, as the response its route sends."""
    response = HttpResponse(page.html, content_type="text/html; charset=utf-8")
    response["Cache-Control"] = "no-store"
    response["X-Frame-Options"] = "SAMEORIGIN"
    response._csp_config = PAGE_POLICY
    return response
