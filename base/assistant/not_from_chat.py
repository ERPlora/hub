"""What the model hears of what is never done from the chat (``tools.NOT_FROM_CHAT``): each screen where the person
does some of it, linked, with what is done there, so that it gives the person that link instead (``said``). The password
they sign in with has no operation here: its page is their account's on erplora.com."""

from collections.abc import Mapping

from live.context import OperationContext
from live.operations import get

from base.assistant.tools import NOT_FROM_CHAT
from base.auth import account_url

HEADER = (
    "Never done from this chat, for anybody: what makes, changes, shows or deletes a secret (PINs and badges, the password"
    " they sign in with, API keys, certificates, the credentials of payment gateways and other providers, email accounts"
    " and the WhatsApp number), emptying the business and taking a copy of its data. When the person asks for one of"
    " these, do not do it, nor anything in its place: say in one sentence that it is done on its screen and link that"
    " screen, as its line says:"
)
PASSWORD = (
    "- [My account]({url}), on erplora.com and on no screen of this business: the password the person signs in with, which"
    " is the one of their erplora.com account. Who does not remember it sets a new one with «Forgot your password?», where"
    " they sign in to erplora.com"
)


def said(ctx: OperationContext, screens: Mapping[str, str]) -> str:
    """The lines of the instructions on what is never done from the chat that ``ctx``'s person may do on a screen they
    may open (``screens``, its name by its path): one line per screen, linked by its name, with the operations done on
    it, and the page of their password last. Nothing when there is none."""
    done: dict[str, list[str]] = {}
    for name, path in NOT_FROM_CHAT.items():
        if path in screens and ctx.has(get(name).permission):
            done.setdefault(path, []).append(name)
    if not done:
        return ""
    lines = [f"- [{screens[path]}]({path}): {', '.join(names)}" for path, names in done.items()]
    return "\n".join([HEADER, *lines, PASSWORD.format(url=account_url())])
