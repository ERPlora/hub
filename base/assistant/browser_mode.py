"""The businesses that also have the assistant that works from the browser (``ASSISTANT_BROWSER_HUBS``; ``*``, all)."""

from django.conf import settings
from django.utils.translation import gettext
from live.context import Scope
from live.errors import OperationError

OFF = "base.assistant_browser_off"


def is_on(scope: Scope) -> bool:
    hubs = settings.ASSISTANT_BROWSER_HUBS
    return "*" in hubs or scope.key in hubs


def require(scope: Scope) -> None:
    if not is_on(scope):
        raise OperationError(
            gettext("The assistant of the browser is not turned on in this business."), code=OFF, status=403
        )
