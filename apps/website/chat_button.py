"""The chat's button on the published page: round, at the bottom right, with the chat's icon and no text, to the chat
page of the business's Chat while it is open and wants it (``app_pages`` asks it). On the business's address the chat
page is a page of the same host, which the button opens in a window over the website (a frame the page's bundle loads
the first time the window opens); on its own domain it is another site's, where a frame would lose the cookie its calls
send back, and the button leads to it."""

from django.utils.translation import pgettext

from apps.website.app_pages import AppPage

PAGE = AppPage(
    app="chat", read="chat.public.page", permission="chat.public", path="chat", wanted=lambda page: page.website_button
)


def view(url: str, name: str, *, window: bool = False) -> dict[str, str | bool]:
    """The button to ``url``, labelled for the business that goes by ``name`` in the active language; none without
    ``url``. With ``window`` it opens ``url`` in a window, whose close button it names too."""
    if not url:
        return {}
    label = pgettext("website", "Write to %(name)s") % {"name": name} if name else pgettext("website", "Write to us")
    if not window:
        return {"href": url, "label": label}
    return {"href": url, "label": label, "window": True, "close": pgettext("website", "Close")}
