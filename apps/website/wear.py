"""The published website wearing another public page of the business that brings its own bundle (``base.public_page``,
the chat's): ``public_home.wear``.

The page is the site's own template, painted as for a visitor (its palette in light and dark, its letters, its mode,
its bar and footer with their links, ``render.site_context``), with the page's head (its script and data, under the
response's nonce) instead of the site's bundle and an empty ``<main data-ep-page>`` in place of the site's sections,
which the page's script fills. The bar and the footer lead back to the site's sections (``/#<section>``), their «Chat»
is this very page, marked as the current one, and there is no round chat button. Inside the site's window (``embed``)
the page is the site's document alone, colours and letters, without bar nor footer. Nothing is kept: the head carries
the response's nonce.
"""

from django.http import HttpRequest
from django.template.loader import render_to_string
from django.utils import translation
from live.context import Scope

from apps.website import app_pages, booking_link, chat_button, menu_link, queries
from apps.website.queries.editor import shown_reviews
from apps.website.render import site_context
from base.business import currency_of


def wear(request: HttpRequest, head: str, *, embed: bool) -> str | None:
    """The page of ``request`` with ``head`` as the live publication wears it; ``None`` without one."""
    hub = request.hub
    scope = Scope("host", hub.slug)
    page = queries.public.published_page(scope)
    if page is None:
        return None
    language = request.LANGUAGE_CODE
    chat = app_pages.address(chat_button.PAGE, scope)
    context = site_context(
        page["template"],
        page["theme"],
        page["content"],
        language,
        name=hub.name or hub.slug,
        currency=currency_of(hub.country),
        catalog=page.get("catalog"),
        reviews=shown_reviews(hub.slug, page["content"], page.get("reviews_snapshot")),
        links={"menus": app_pages.address(menu_link.PAGE, scope), "book": app_pages.address(booking_link.PAGE, scope)},
    )
    with translation.override(language):
        here = {**chat_button.view(chat, context["site_name"]), "here": True} if chat else {}
        context.update(head=head, home="/", chat=here, page=f"website/templates/{page['template']}.html")
        return render_to_string("website/wear_embed.html" if embed else "website/wear.html", context)
