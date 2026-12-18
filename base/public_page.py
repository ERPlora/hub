"""A page of base's public door with a bundle of its own instead of the SPA's: its app names the page's entry of the
Vite build in ``public_entries`` of its ``LiveAppConfig`` (``{"<page>": "frontend/<entry>.ts"}``), as the chat does for
a light page with no Ionic and no shell.

The page's HTML names that entry under the response's nonce (``{% hub_assets %}``, as the shell's strict CSP asks), with
the SDK's config (``spa-config``) and the door's block in its head, and an empty ``<main data-ep-page>`` its script
mounts on. It sets the CSRF cookie the page's calls send back and is never cached, as the shell is. While the business
publishes its website, the website wears it (``base.public_home.wear``): its bar, its footer, its colours and its
letters, or only its colours and letters inside its own window (``?embed=1``, the frame of the website's chat window).
Without one it is a neutral page that follows the device's light or dark, with the Hub's icons as the SPA's.
"""

from django.http import HttpRequest, HttpResponse
from django.middleware.csp import get_nonce
from django.middleware.csrf import get_token
from django.template.loader import render_to_string
from django.utils.cache import add_never_cache_headers
from live.spa import spa_config, spa_icons

from base import public_home

#: Where an app names the pages that bring their own bundle, and the query that asks for the page of a window.
PUBLIC_ENTRIES = "public_entries"
EMBED_PARAM = "embed"


def served(request: HttpRequest, entry: str, blocks: dict) -> HttpResponse:
    """The page whose bundle is the Vite entry ``entry``, with ``blocks`` (``{id: data}``) beside the SDK's config."""
    config = spa_config(request)
    # Evaluated now: ``{% hub_assets %}`` puts a nonce only once the response's has been asked for.
    nonce = str(get_nonce(request))
    head = render_to_string(
        "base/public_page_head.html",
        {"entry": entry, "blocks": {"spa-config": config, **blocks}, "csp_nonce": nonce},
        request=request,
    )
    html = public_home.wear(request, head, embed=request.GET.get(EMBED_PARAM) == "1")
    if html is None:
        hub = request.hub
        context = {"head": head, "title": hub.name or hub.slug, "lang": config["lang"], "icons": spa_icons()}
        html = render_to_string("base/public_page.html", context, request=request)
    # The page's calls send this cookie back (Django's CSRF check on the door's POSTs).
    get_token(request)
    response = HttpResponse(html)
    add_never_cache_headers(response)
    return response
