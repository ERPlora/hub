"""``website.public.look``: the published site's look, which the business's other public pages wear (the menus' page of
Menus and combos), handed to them by base's public door in the page's HTML (``public_home.look``).

It answers under the same guard as the public reads (404 ``app_inactive`` while the module is off, 404
``website.not_published`` without a live publication) and only with what the published page shows to anybody: its
template, colour mode, palette in light and dark, letters, the name and logo of its bar, its footer's line and the
links of its bar to the business's other pages (``app_pages``, each answer kept a minute). It is read once per page
opened, never by the API.
"""

from django.utils import translation
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.website import app_pages, booking_link, menu_link
from apps.website.look import COLOUR_ROLES, LETTERS, LookOut
from apps.website.palettes import resolve
from apps.website.queries.public import live_site
from apps.website.schemas import Content, NoIn, Theme
from base.operations import business_name


# Not an assistant tool: what the business's public pages wear.
@operation("website.public.look", kind="query", permission=None, input=NoIn, output=LookOut, ai=INTERNAL)
def public_look(ctx: OperationContext, data: NoIn) -> dict:
    published = live_site(ctx.scope).published_content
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
        "links": _links(ctx),
    }


def _links(ctx: OperationContext) -> list[dict[str, str]]:
    """«Our menus» and «Book», as the site's bar shows them, while their pages answer."""
    with translation.override(ctx.language):
        shown = (
            menu_link.view(app_pages.address(menu_link.PAGE, ctx.scope)),
            booking_link.view(app_pages.address(booking_link.PAGE, ctx.scope)),
        )
    return [link for link in shown if link]
