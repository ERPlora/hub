"""Chat's routes for the team: each route calls exactly one operation and holds no logic.

No path parameters: ids travel in the input (query string on GET, body on POST). The public page's operations have no
route here: its script calls them through the Hub's public door (``/p/<slug>/api/<operation>``), as nobody signed in.
"""

from django.apps import apps
from live.ninja import bind, run_operation
from ninja import Query, Router
from ninja.decorators import decorate_view

from apps.chat import queries, services
from apps.chat.schemas import ConversationRefIn, SettingsIn
from apps.chat.schemas.conversations import ConversationListIn, NoticesIn, SendIn, SetStatusIn
from apps.chat.schemas.messages import AttachmentIn, MessagesIn
from base.qr import QR_OPENAPI, QrFileIn, served
from base.request_body import accept_body_up_to

router = Router(tags=["chat"])

#: An answer weighs what a message of the chat page does: up to 20 MB of files, in base64.
ANSWER_BODY = apps.get_app_config("chat").public_body_bytes


@bind(router, "chat.settings.get", "/chat/settings")
async def settings_get(request):
    return await run_operation(request, queries.settings.settings_get)


@bind(router, "chat.settings.update", "/chat/settings/update")
async def settings_update(request, data: SettingsIn):
    return await run_operation(request, services.settings.settings_update, data)


@bind(router, "chat.page.qr", "/chat/page/qr", openapi_extra=QR_OPENAPI)
async def page_qr(request, params: Query[QrFileIn]):
    return served(request, await run_operation(request, queries.page_qr.page_qr, params))


# Conversations


@bind(router, "chat.conversation.list", "/chat/conversations")
async def conversation_list(request, params: Query[ConversationListIn]):
    return await run_operation(request, queries.conversations.list_conversations, params)


@bind(router, "chat.conversation.get", "/chat/conversations/detail")
async def conversation_get(request, params: Query[ConversationRefIn]):
    return await run_operation(request, queries.conversations.conversation_get, params)


@bind(router, "chat.conversation.count_unread", "/chat/conversations/count_unread")
async def conversation_count_unread(request):
    return await run_operation(request, queries.bell.count_unread)


@bind(router, "chat.conversation.notices", "/chat/conversations/notices")
async def conversation_notices(request, params: Query[NoticesIn]):
    return await run_operation(request, queries.bell.notices, params)


@bind(router, "chat.conversation.read", "/chat/conversations/read")
async def conversation_read(request, data: ConversationRefIn):
    return await run_operation(request, services.conversations.read, data)


@bind(router, "chat.conversation.set_status", "/chat/conversations/set_status")
async def conversation_set_status(request, data: SetStatusIn):
    return await run_operation(request, services.conversations.set_status, data)


@bind(router, "chat.conversation.block", "/chat/conversations/block")
async def conversation_block(request, data: ConversationRefIn):
    return await run_operation(request, services.blocking.block, data)


@bind(router, "chat.conversation.unblock", "/chat/conversations/unblock")
async def conversation_unblock(request, data: ConversationRefIn):
    return await run_operation(request, services.blocking.unblock, data)


# Messages and their files


@bind(router, "chat.message.list", "/chat/messages")
async def message_list(request, params: Query[MessagesIn]):
    return await run_operation(request, queries.messages.message_list, params)


@bind(router, "chat.message.send", "/chat/messages/send")
@decorate_view(accept_body_up_to(ANSWER_BODY))
async def message_send(request, data: SendIn):
    return await run_operation(request, services.replies.send, data)


@bind(router, "chat.attachment.get", "/chat/attachments")
async def attachment_get(request, params: Query[AttachmentIn]):
    return await run_operation(request, queries.attachments.attachment_get, params)
