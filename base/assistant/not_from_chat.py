"""What the model hears of what is never done from the chat (``tools.NOT_FROM_CHAT``): each screen where the person
does some of it, linked, with what is done there, so that it gives the person that link instead (``said``)."""

from collections.abc import Mapping

from live.context import OperationContext
from live.operations import get

from base.assistant.tools import NOT_FROM_CHAT

HEADER = (
    "Never done from this chat, for anybody: what makes, changes, shows or deletes a secret (PINs and badges, API keys,"
    " certificates, the credentials of payment gateways and other providers, email accounts and the WhatsApp number),"
    " emptying the business and taking a copy of its data. When the person asks for one of these, do not do it, nor"
    " anything in its place: say in one sentence that it is done on its screen and link that screen, as its line says:"
)


def said(ctx: OperationContext, screens: Mapping[str, str]) -> str:
    """The lines of the instructions on what is never done from the chat that ``ctx``'s person may do on a screen they
    may open (``screens``, its name by its path): one line per screen, linked by its name, with the operations done on
    it. Nothing when there is none."""
    done: dict[str, list[str]] = {}
    for name, path in NOT_FROM_CHAT.items():
        if path in screens and ctx.has(get(name).permission):
            done.setdefault(path, []).append(name)
    if not done:
        return ""
    return "\n".join([HEADER, *(f"- [{screens[path]}]({path}): {', '.join(names)}" for path, names in done.items())])
