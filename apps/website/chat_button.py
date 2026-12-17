"""The chat's button on the published page: round, at the bottom right, with the chat's icon and no text, to the chat
page of the business's Chat while it is open and wants it (``app_pages`` asks it), with «Chat» in the bar and in the
footer. On the business's address the chat page is a page of the same host, which the button and the links open in one
window over the website (a frame the page's bundle loads the first time the window opens); on its own domain it is
another site's, where a frame would lose the cookie its calls send back, and they lead to it."""

from django.utils.translation import pgettext

from apps.website.app_pages import AppPage

PAGE = AppPage(
    app="chat", read="chat.public.page", permission="chat.public", path="chat", wanted=lambda page: page.website_button
)


def view(url: str, name: str, *, window: bool = False) -> dict[str, str | bool]:
    """The button to ``url``, labelled for the business that goes by ``name`` in the active language, and the words of
    the links to it; none without ``url``. With ``window`` they open ``url`` in a window, whose close button it names
    too."""
    if not url:
        return {}
    label = pgettext("website", "Write to %(name)s") % {"name": name} if name else pgettext("website", "Write to us")
    said = {"href": url, "label": label, "link": pgettext("website", "Chat")}
    if not window:
        return said
    return {**said, "window": True, "close": pgettext("website", "Close")}
