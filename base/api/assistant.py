"""Routes of the assistant, a report to support and a pass to erplora.com."""

from live.ninja import bind, run_operation
from ninja import Router
from ninja.decorators import decorate_view

from base import assistant, queries, services
from base.request_body import accept_body_up_to
from base.schemas.assistant import AssistantReportIn, AssistantTurnIn
from base.schemas.saas_pass import SaasPassIn

router = Router()


#: A turn's body: the conversation and the attachments of its last question, in base64 (the gateway takes 32 MB).
MAX_ASSISTANT_TURN_BODY = 32 * 1024 * 1024


# The 200 is a stream (text/event-stream) of the turn's frames (base/assistant/gateway.py ``turn_frames``), not the JSON of
# its operation's output, which is what the stream is made of.
@bind(router, "base.assistant.turn", "/assistant/turn")
@decorate_view(accept_body_up_to(MAX_ASSISTANT_TURN_BODY))
async def assistant_turn(request, data: AssistantTurnIn):
    # What its tools wait on erplora.com for (a search in ERPlora's documentation, this month's messages) goes before
    # its transaction.
    with assistant.gateway.prepared(await assistant.gateway.prepare(request, data)):
        plan = await run_operation(request, services.assistant.assistant_turn, data)
    return assistant.gateway.turn_response(request, plan.model_dump(mode="json"))


@bind(router, "base.assistant.usage", "/assistant/usage")
async def assistant_usage(request):
    return await run_operation(request, queries.assistant.assistant_usage)


@bind(router, "base.assistant.report", "/assistant/report")
async def assistant_report(request, data: AssistantReportIn):
    return await run_operation(request, services.assistant.assistant_report, data)


@bind(router, "base.saas_pass.create", "/saas-pass")
async def saas_pass_create(request, data: SaasPassIn):
    return await run_operation(request, services.saas_pass.saas_pass_create, data)
