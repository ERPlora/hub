"""The chat's button on the published page: round, at the bottom right, with the chat's icon and no text, to the chat
page of the business's Chat while it is open and wants it (``app_pages`` asks it)."""

from django.utils.translation import pgettext

from apps.website.app_pages import AppPage

PAGE = AppPage(
    app="chat", read="chat.public.page", permission="chat.public", path="chat", wanted=lambda page: page.website_button
)


def view(url: str, name: str) -> dict[str, str]:
    """The button to ``url``, labelled for the business that goes by ``name`` in the active language; none without
    ``url``."""
    if not url:
        return {}
    label = pgettext("website", "Write to %(name)s") % {"name": name} if name else pgettext("website", "Write to us")
    return {"href": url, "label": label}
