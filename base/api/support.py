"""Routes of ERPlora's support: the chat and «Report a problem»."""

import base64

from live.ninja import bind, run_operation
from ninja import Query, Router
from ninja.decorators import decorate_view

from base import queries, services, support_chat
from base.request_body import accept_body_up_to
from base.schemas.support_chat import SupportAttachmentIn, SupportMessagesIn, SupportSendIn
from base.schemas.support_report import SupportReportIn

router = Router()

#: A message's body: 20 MB of files in base64 (27 962 028 characters), its 10 000 characters and its JSON around them.
MAX_SEND_BODY = 28_100_000


@bind(router, "base.support.messages", "/support/messages")
async def support_messages(request, params: Query[SupportMessagesIn]):
    return await run_operation(request, queries.support_chat.support_messages, params)


@bind(router, "base.support.send", "/support/messages/send")
@decorate_view(accept_body_up_to(MAX_SEND_BODY))
async def support_send(request, data: SupportSendIn):
    return await run_operation(request, services.support_chat.support_send, data)


@bind(router, "base.support.read", "/support/messages/read")
async def support_read(request):
    return await run_operation(request, services.support_chat.support_read)


@bind(router, "base.support.unread", "/support/unread")
async def support_unread(request):
    return await run_operation(request, queries.support_chat.support_unread)


@bind(
    router,
    "base.support.attachment",
    "/support/attachments",
    openapi_extra={
        "responses": {
            200: {
                "description": "The file's bytes: shown if it is a photo or a video, else an attachment.",
                "content": {"application/octet-stream": {"schema": {"type": "string", "format": "binary"}}},
            }
        }
    },
)
async def support_attachment(request, params: Query[SupportAttachmentIn]):
    file = await run_operation(request, queries.support_chat.support_attachment, params)
    return support_chat.file_response(base64.b64decode(file.content_base64), file.content_type, file.name)


@bind(router, "base.support.report", "/support/report")
async def support_report(request, data: SupportReportIn):
    return await run_operation(request, services.support_report.support_report, data)
