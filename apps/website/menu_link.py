"""The link to the business's menus on the published page: «Our menus», first in the bar and in the footer, to the
menus' page of Menus and combos while it has one, that is while a menu is published (``app_pages`` asks it; without
one, the page does not exist)."""

from django.utils.translation import pgettext

from apps.website.app_pages import AppPage

PAGE = AppPage(app="combo", read="combo.public.menu", permission="combo.public", path="menu")


def view(url: str) -> dict[str, str]:
    """The link to ``url`` in the active language; none without ``url``."""
    return {"href": url, "label": pgettext("website", "Our menus")} if url else {}
