"""The assistant that works from the browser: a round of its model, passed on to erplora.com."""

from live import assistant as shared
from live.context import OperationContext
from live.meta import all_live_app_configs
from live.operations import operation

from base.assistant import not_from_chat, page_tools
from base.ai import attachments, browser_mode
from base.permissions import VIEW_HOME
from base.schemas.assistant_browser import BrowserTurnIn, BrowserTurnOut

from .assistant import LAST_ROUND, linkable_screens


@operation(
    "base.assistant.browser_turn",
    kind="command",
    permission=VIEW_HOME,
    input=BrowserTurnIn,
    output=BrowserTurnOut,
    ai={"description": "Not an assistant tool (a round of the assistant's own model, from the browser)."},
    # It only makes ready what goes to erplora.com.
    database=False,
)
def assistant_browser_turn(ctx: OperationContext, data: BrowserTurnIn) -> dict:
    """One round of the browser's assistant, passed on to the model as the browser made it: the Hub runs nothing and
    nothing waits.

    The last round allowed offers no tool and says so before the instructions; a model that still asks for one after
    hearing so twice goes no further. The instructions end with what is never done from the chat, with the link to the
    screen where the person does it, and then the language of the answer."""
    browser_mode.require(ctx.scope)
    rounds = shared.rounds(data.messages)
    last = rounds >= shared.MAX_ROUNDS
    instructions = _with_not_from_chat(ctx, data.instructions)
    return {
        "messages": page_tools.with_now(attachments.for_gateway(data.messages), data.page_now),
        "instructions": f"{LAST_ROUND}\n\n{instructions}" if last else instructions,
        "index": data.index,
        "tools": page_tools.offered(page_tools.alone_or_all(data.page_tools), last=last),
        "continuation": data.continuation,
        "stop": "assistant.too_many_steps" if rounds > shared.MAX_ROUNDS + 1 else "",
        "append": [],
        "executed": [],
        "pending": [],
    }


def _with_not_from_chat(ctx: OperationContext, instructions: str) -> str:
    """``instructions`` with what is never done from the chat before their last paragraph, the language of the answer.
    The screens of every app may be linked: which apps are on is in the database, which this round does not touch, and the
    index the browser sends names the ones off."""
    apps = {config.label: config for config in all_live_app_configs()}
    never = not_from_chat.said(ctx, linkable_screens(ctx, apps))
    rules, _, language = instructions.rpartition("\n\n")
    return "\n\n".join(part for part in (rules, never, language) if part)
