"""The chat's button on the published page: round, at the bottom right, with the chat's icon and no text, to the chat
page of the business's Chat.

Chat is asked by its read's name (``chat.public.page``), as the catalog asks its sources, with a context that may read
only that and only while it is on in the hub: Chat off, not there or not wanting the button means no button, never an
error. Its answer is kept a minute, so a visit served from the kept page opens no transaction of its own.
"""

from django.core.cache import cache
from django.utils.translation import pgettext
from live.context import OperationContext, Scope
from live.errors import AppInactive
from live.operations import UnknownOperation, get

from base.apps_on import active_apps

CHAT = "chat"
PAGE = "chat.public.page"
READ = frozenset({"chat.public"})
#: How long Chat's answer is kept, in seconds.
KEPT = 60


def shown(scope: Scope) -> bool:
    """Whether ``scope``'s Chat wants its button on the website: on in the hub, open and switched on."""
    key = f"website:chat:{scope.key}"
    answer = cache.get(key)
    if answer is None:
        answer = _asked(scope)
        cache.set(key, answer, KEPT)
    return answer


def _asked(scope: Scope) -> bool:
    if CHAT not in active_apps(scope):
        return False
    try:
        page = get(PAGE)
        return bool(page(OperationContext(scope=scope, actor=None, permissions=READ), page.input()).website_button)
    except AppInactive, UnknownOperation:
        return False


def href(slug: str, hub_address: str = "") -> str:
    """The chat page of ``slug``'s business: on the address the page is served on, or on ``hub_address``, its address
    on erplora.com, for a page served on its own domain, where there is no ``/p/``."""
    return f"{hub_address or '/'}p/{slug}/chat"


def view(url: str, name: str) -> dict[str, str]:
    """The button to ``url``, labelled for the business that goes by ``name`` in the active language; none without
    ``url``."""
    if not url:
        return {}
    label = pgettext("website", "Write to %(name)s") % {"name": name} if name else pgettext("website", "Write to us")
    return {"href": url, "label": label}
