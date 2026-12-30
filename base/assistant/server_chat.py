"""Whether the chat of the assistant runs on the server in this environment (``ASSISTANT_SERVER_CHAT_ENABLED``). Off, the
chat has only the assistant that works from the browser (``browser_mode``); the work nobody watches in the chat
(``once``) does not go through the chat's turn and is not touched."""

from django.conf import settings
from django.utils.translation import gettext
from live.errors import OperationError

OFF = "base.assistant_server_off"


def is_on() -> bool:
    return settings.ASSISTANT_SERVER_CHAT_ENABLED


def require() -> None:
    if not is_on():
        raise OperationError(
            gettext("The assistant's chat does not run on the server here: use the assistant that works from the browser."),
            code=OFF,
            status=403,
        )
