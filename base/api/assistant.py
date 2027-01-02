"""Routes of the assistant, a report to support and a pass to erplora.com."""

from live.ninja import bind, run_operation
from ninja import Router

from base import queries, services
from base.schemas.assistant import AssistantReportIn
from base.schemas.saas_pass import SaasPassIn

router = Router()

#: A turn's body: the conversation and the attachments of its last question, in base64 (the gateway takes 32 MB).
MAX_ASSISTANT_TURN_BODY = 32 * 1024 * 1024


@bind(router, "base.assistant.usage", "/assistant/usage")
async def assistant_usage(request):
    return await run_operation(request, queries.assistant.assistant_usage)


@bind(router, "base.assistant.report", "/assistant/report")
async def assistant_report(request, data: AssistantReportIn):
    return await run_operation(request, services.assistant.assistant_report, data)


@bind(router, "base.saas_pass.create", "/saas-pass")
async def saas_pass_create(request, data: SaasPassIn):
    return await run_operation(request, services.saas_pass.saas_pass_create, data)
