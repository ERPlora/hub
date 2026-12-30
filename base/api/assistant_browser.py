"""Route of the assistant that works from the browser."""

from live.ninja import bind, run_operation
from ninja import Router
from ninja.decorators import decorate_view

from base import services
from base.assistant import gateway
from base.request_body import accept_body_up_to
from base.schemas.assistant_browser import BrowserTurnIn

from .assistant import MAX_ASSISTANT_TURN_BODY

router = Router()


# The 200 is a stream (text/event-stream) of the round's frames, as the one of the turn of the server's assistant.
@bind(router, "base.assistant.browser_turn", "/assistant/browser/turn")
@decorate_view(accept_body_up_to(MAX_ASSISTANT_TURN_BODY))
async def assistant_browser_turn(request, data: BrowserTurnIn):
    plan = await run_operation(request, services.assistant_browser.assistant_browser_turn, data)
    return gateway.turn_response(request, plan.model_dump(mode="json"), path=gateway.BROWSER_TURN_PATH)
