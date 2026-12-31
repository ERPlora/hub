"""The businesses whose assistant of the browser learns the operations from the catalogue (``ASSISTANT_CATALOG_HUBS``;
``*``, all); it changes nothing where that assistant is off."""

from django.conf import settings
from live.context import Scope

from base.assistant import browser_mode


def is_on(scope: Scope) -> bool:
    hubs = settings.ASSISTANT_CATALOG_HUBS
    return browser_mode.is_on(scope) and ("*" in hubs or scope.key in hubs)
