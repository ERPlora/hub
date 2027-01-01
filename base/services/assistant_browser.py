"""The assistant that works from the browser: a round of its model, passed on to erplora.com."""

from live import assistant as shared
from live.context import OperationContext
from live.operations import operation

from base.assistant import page_tools
from base.ai import attachments, browser_mode
from base.permissions import VIEW_HOME
from base.schemas.assistant_browser import BrowserTurnIn, BrowserTurnOut

from .assistant import LAST_ROUND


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
    """A round made ready for the gateway, as the browser sent it. The one that reaches ``shared.MAX_ROUNDS`` offers no
    tool and says so before the instructions, which end with the language of the answer; a model that still asks for one
    after hearing so twice goes no further (``stop``)."""
    browser_mode.require(ctx.scope)
    rounds = shared.rounds(data.messages)
    last = rounds >= shared.MAX_ROUNDS
    return {
        "messages": page_tools.with_now(attachments.for_gateway(data.messages), data.page_now),
        "instructions": f"{LAST_ROUND}\n\n{data.instructions}" if last else data.instructions,
        "index": data.index,
        "tools": page_tools.offered(page_tools.alone_or_all(data.page_tools), last=last),
        "continuation": data.continuation,
        "stop": "assistant.too_many_steps" if rounds > shared.MAX_ROUNDS + 1 else "",
        "append": [],
        "executed": [],
        "pending": [],
    }
