"""The pages of the business's other apps that its published page links to, where base's public door serves them
(``/p/<slug>/<page>``, or ``/<page>`` for one at the root of the business's address): the chat's (``chat_button``), the
menus' (``menu_link``) and the booking page (``booking_link``).

Each app is asked by its read's name, as the catalog asks its sources, with a context that may read only that and only
while the app is on in the hub: the app off, not there, refusing or without its page means no link, never an error. Its
answer is kept a minute, so a visit served from the kept page opens no transaction of its own.
"""

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from django.core.cache import cache
from live.context import OperationContext, Scope
from live.errors import AppInactive, NotFound
from live.operations import UnknownOperation, get

from base.apps_on import active_apps
from base.public_door import page_path

#: How long an app's answer is kept, in seconds.
KEPT = 60


def _any_answer(answer: Any) -> bool:
    return True


@dataclass(frozen=True)
class AppPage:
    """The public page ``path`` of ``app``, linked while ``read`` (asked holding only ``permission``) answers and
    ``wanted`` says so of its answer."""

    app: str
    read: str
    permission: str
    path: str
    wanted: Callable[[Any], bool] = _any_answer


def address(page: AppPage, scope: Scope, hub_address: str = "") -> str:
    """Where a link to ``page`` goes on ``scope``'s website, or ``""`` while it has none: on the address the website is
    served on, or on ``hub_address``, its address on erplora.com, for a website served on its own domain, where the
    door serves no page."""
    return f"{hub_address or '/'}{page_path(page.path, scope.key)}" if _shown(page, scope) else ""


def _shown(page: AppPage, scope: Scope) -> bool:
    key = f"website:{page.path}:{scope.key}"
    answer = cache.get(key)
    if answer is None:
        answer = _asked(page, scope)
        cache.set(key, answer, KEPT)
    return answer


def _asked(page: AppPage, scope: Scope) -> bool:
    if page.app not in active_apps(scope):
        return False
    try:
        read = get(page.read)
        ctx = OperationContext(scope=scope, actor=None, permissions=frozenset({page.permission}))
        return bool(page.wanted(read(ctx, read.input())))
    except AppInactive, NotFound, UnknownOperation:
        return False
