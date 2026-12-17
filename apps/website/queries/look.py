"""``website.public.look``: the published site's look, which the business's other public pages wear (the menus' page of
Menus and combos), handed to them by base's public door in the page's HTML (``public_home.look``).

It answers under the same guard as the public reads (404 ``app_inactive`` while the module is off, 404
``website.not_published`` without a live publication) and only with what the published page shows to anybody: its
template, colour mode, palette in light and dark, letters, the name and logo of its bar, its footer's line, and the
links of its bar and of its footer as the page itself paints them: the business's other pages (``app_pages``, each
answer kept a minute), its sections (``render.section_links``, the page's own) and «Log in». It is read once per page
opened, never by the API.
"""

from django.utils import translation
from django.utils.translation import pgettext
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.website import app_pages, booking_link, chat_button, menu_link
from apps.website.look import COLOUR_ROLES, LETTERS, LookOut
from apps.website.palettes import resolve
from apps.website.queries.editor import shown_reviews
from apps.website.queries.public import live_site
from apps.website.render import LOGIN_PATH, section_links
from apps.website.schemas import Content, NoIn, Theme
from base.operations import business_currency, business_name


# Not an assistant tool: what the business's public pages wear.
@operation("website.public.look", kind="query", permission=None, input=NoIn, output=LookOut, ai=INTERNAL)
def public_look(ctx: OperationContext, data: NoIn) -> dict:
    site = live_site(ctx.scope)
    published = site.published_content
    theme = Theme.model_validate(published["theme"])
    content = Content.model_validate(published["content"])
    colours = resolve(theme.palette, theme.custom.model_dump() if theme.custom else None)
    return {
        "template": published["template"],
        "mode": theme.mode,
        **{mode: {role: colours[mode][role] for role in COLOUR_ROLES} for mode in ("light", "dark")},
        "letters": LETTERS[published["template"]],
        "name": content.topbar.name or business_name(ctx.scope) or ctx.scope.key,
        "logo_url": content.topbar.logo.url if content.topbar.logo else "",
        "footer_text": content.footer.text,
        **_links(ctx, site),
    }


def _links(ctx: OperationContext, site) -> dict:
    """The links of the site's bar («Our menus», «Book», «Chat», its sections) and of its footer («Our menus», «Chat»,
    its sections), and «Log in», in the visitor's language, as the published page paints them. «Chat» leads to the
    chat's page: only the website itself opens it in a window."""
    published = site.published_content
    reviews = shown_reviews(ctx.scope.key, published["content"], site.reviews_snapshot)
    with translation.override(ctx.language):
        menus = menu_link.view(app_pages.address(menu_link.PAGE, ctx.scope))
        book = booking_link.view(app_pages.address(booking_link.PAGE, ctx.scope))
        chat = _chat_link(app_pages.address(chat_button.PAGE, ctx.scope))
        sections = section_links(published["content"], published.get("catalog"), business_currency(ctx.scope), reviews)
        login = {"href": f"/{LOGIN_PATH}", "label": pgettext("website", "Log in")}
    return {
        "bar_links": [link for link in (menus, book, chat) if link] + sections,
        "footer_links": [link for link in (menus, chat) if link] + sections,
        "login": login,
    }


def _chat_link(url: str) -> dict[str, str]:
    """«Chat» to ``url`` in the active language; none without ``url``."""
    said = chat_button.view(url, "")
    return {"href": said["href"], "label": said["link"]} if said else {}
