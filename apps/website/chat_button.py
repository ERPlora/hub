"""The chat's button on the published page: round, at the bottom right, with the chat's icon and no text, to the chat
page of the business's Chat while it is open and wants it (``app_pages`` asks it), with «Chat» in the bar and in the
footer. On the business's address the chat page is a page of the same host, which the button and the links open in one
window over the website (a frame the page's bundle loads as the visitor nears them, ``frontend/public/chat.ts``); on its
own domain it is another site's, where a frame would lose the cookie its calls send back, and they lead to it."""

from django.utils.translation import pgettext

from apps.website.app_pages import AppPage
from base.public_page import EMBED_PARAM

PAGE = AppPage(
    app="chat", read="chat.public.page", permission="chat.public", path="chat", wanted=lambda page: page.website_button
)


def view(url: str, name: str, *, window: bool = False) -> dict[str, str | bool]:
    """The button to ``url``, labelled for the business that goes by ``name`` in the active language, and the words of
    the links to it; none without ``url``. With ``window`` they open ``url`` in a window, a frame of the page as the
    window wears it (``?embed=1``: the site's colours and letters, without its bar nor its footer), whose one header
    and close button the page paints; the window's own close button, which it names too, is there until then."""
    if not url:
        return {}
    label = pgettext("website", "Write to %(name)s") % {"name": name} if name else pgettext("website", "Write to us")
    said = {"href": url, "label": label, "link": pgettext("website", "Chat")}
    if not window:
        return said
    return {**said, "window": True, "frame": f"{url}?{EMBED_PARAM}=1", "close": pgettext("website", "Close")}
