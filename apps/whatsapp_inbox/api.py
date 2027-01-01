"""Ninja routes of the WhatsApp inbox: each route calls exactly one operation and holds no logic.

No path parameters (as ``apps.demo``): a conversation's ``id`` travels in the input. What erplora.com
pushes (a message, a delivery status, the channel's state) has no route here: ``base`` mounts
``/internal/whatsapp/*`` and runs those operations as the system (WORKBOOK «Contrato con base»).
"""

from live.ninja import bind, run_operation
from ninja import Query, Router
from ninja.decorators import decorate_view

from apps.whatsapp_inbox import queries, services
from apps.whatsapp_inbox.notify_schemas import NotifyIn
from apps.whatsapp_inbox.schemas.agents import AgentListIn
from apps.whatsapp_inbox.schemas.channel import ChannelConnectIn
from apps.whatsapp_inbox.schemas.conversations import (
    AssignIn,
    ByPhoneIn,
    ConversationListIn,
    LinkCustomerIn,
    NoticesIn,
    SetStatusIn,
)
from apps.whatsapp_inbox.schemas.fields import ConversationRefIn
from apps.whatsapp_inbox.schemas.messages import MessageRefIn, MessageListIn
from apps.whatsapp_inbox.schemas.notes import NoteAddIn, NoteListIn, NoteRefIn
from apps.whatsapp_inbox.schemas.proposals import ProposalAnswerIn, ProposalListIn
from apps.whatsapp_inbox.schemas.sending import SendIn
from apps.whatsapp_inbox.schemas.settings import SettingsUpdateIn
from apps.whatsapp_inbox.schemas.template_samples import MAX_SAMPLE_BASE64, TemplateSampleRefIn, TemplateSampleUploadIn
from apps.whatsapp_inbox.schemas.templates import TemplateCreateIn, TemplateListIn, TemplateRefIn, TemplateUpdateIn
from base.request_body import accept_body_up_to

router = Router(tags=["whatsapp_inbox"])

#: The header file's body (F29): a 25 MB document in base64 at most (``MAX_SAMPLE_BASE64``) and its JSON.
MAX_SAMPLE_BODY = MAX_SAMPLE_BASE64 + 4096


# Conversations


@bind(router, "whatsapp_inbox.conversation.list", "/whatsapp_inbox/conversations")
async def conversation_list(request, params: Query[ConversationListIn]):
    return await run_operation(request, queries.conversations.list_conversations, params)


@bind(
    router, "whatsapp_inbox.conversation.detail", "/whatsapp_inbox/conversations/detail"
)
async def conversation_detail(request, params: Query[ConversationRefIn]):
    return await run_operation(request, queries.conversations.conversation_get, params)


@bind(
    router,
    "whatsapp_inbox.conversation.by_phone",
    "/whatsapp_inbox/conversations/by_phone",
)
async def conversation_by_phone(request, params: Query[ByPhoneIn]):
    return await run_operation(request, queries.conversations.conversation_by_phone, params)


@bind(
    router,
    "whatsapp_inbox.conversation.summary",
    "/whatsapp_inbox/conversations/summary",
)
async def conversation_summary(request):
    return await run_operation(request, queries.conversations.conversation_summary)


@bind(
    router,
    "whatsapp_inbox.conversation.count_awaiting_reply",
    "/whatsapp_inbox/conversations/count_awaiting_reply",
)
async def conversation_count_awaiting_reply(request):
    return await run_operation(request, queries.notices.count_awaiting_reply)


@bind(
    router,
    "whatsapp_inbox.conversation.notices",
    "/whatsapp_inbox/conversations/notices",
)
async def conversation_notices(request, params: Query[NoticesIn]):
    return await run_operation(request, queries.notices.notices, params)


@bind(
    router,
    "whatsapp_inbox.conversation.mark_read",
    "/whatsapp_inbox/conversations/mark_read",
)
async def conversation_mark_read(request, data: ConversationRefIn):
    return await run_operation(request, services.conversations.mark_read, data)


@bind(
    router, "whatsapp_inbox.conversation.assign", "/whatsapp_inbox/conversations/assign"
)
async def conversation_assign(request, data: AssignIn):
    return await run_operation(request, services.conversations.assign, data)


@bind(
    router,
    "whatsapp_inbox.conversation.set_status",
    "/whatsapp_inbox/conversations/set_status",
)
async def conversation_set_status(request, data: SetStatusIn):
    return await run_operation(request, services.conversations.set_status, data)


@bind(
    router,
    "whatsapp_inbox.conversation.link_customer",
    "/whatsapp_inbox/conversations/link_customer",
)
async def conversation_link_customer(request, data: LinkCustomerIn):
    return await run_operation(request, services.conversations.link_customer, data)


@bind(
    router, "whatsapp_inbox.conversation.erase", "/whatsapp_inbox/conversations/erase"
)
async def conversation_erase(request, data: ConversationRefIn):
    return await run_operation(request, services.erasing.erase, data)


@bind(router, "whatsapp_inbox.conversation.flag", "/whatsapp_inbox/conversations/flag")
async def conversation_flag(request, data: ConversationRefIn):
    return await run_operation(request, services.conversations.flag, data)


@bind(
    router,
    "whatsapp_inbox.conversation.resume_auto_reply",
    "/whatsapp_inbox/conversations/resume_auto_reply",
)
async def conversation_resume_auto_reply(request, data: ConversationRefIn):
    return await run_operation(request, services.auto_reply.resume_auto_reply, data)


@bind(router, "whatsapp_inbox.proposal.list", "/whatsapp_inbox/proposals")
async def proposal_list(request, params: Query[ProposalListIn]):
    return await run_operation(request, queries.proposals.list_proposals, params)


@bind(router, "whatsapp_inbox.proposal.answer", "/whatsapp_inbox/proposals/answer")
async def proposal_answer(request, data: ProposalAnswerIn):
    return await run_operation(request, services.proposal_answers.answer_proposal, data)


# Messages


@bind(router, "whatsapp_inbox.message.list", "/whatsapp_inbox/messages")
async def message_list(request, params: Query[MessageListIn]):
    return await run_operation(request, queries.messages.list_messages, params)


@bind(router, "whatsapp_inbox.message.get", "/whatsapp_inbox/messages/detail")
async def message_get(request, params: Query[MessageRefIn]):
    return await run_operation(request, queries.messages.get_message, params)


@bind(
    router, "whatsapp_inbox.message.send", "/whatsapp_inbox/messages/send", status=201,
    description="Sends a WhatsApp message to a customer: free text only within 24 hours of the customer's last "
    "message, otherwise an approved template with its variables; marketing templates only to customers who consented. "
    "client_message_id is new for each message and the same on a retry: it really goes out, once.",
)
async def message_send(request, data: SendIn):
    return await run_operation(request, services.sending.send_message, data)


@bind(
    router, "whatsapp_inbox.message.notify", "/whatsapp_inbox/messages/notify", status=201
)
async def message_notify(request, data: NotifyIn):
    return await run_operation(request, services.sending.notify, data)


@bind(router, "whatsapp_inbox.message.retry", "/whatsapp_inbox/messages/retry")
async def message_retry(request, data: MessageRefIn):
    return await run_operation(request, services.sending.retry_message, data)


# Notes


@bind(router, "whatsapp_inbox.note.list", "/whatsapp_inbox/notes")
async def note_list(request, params: Query[NoteListIn]):
    return await run_operation(request, queries.notes.list_notes, params)


@bind(router, "whatsapp_inbox.note.add", "/whatsapp_inbox/notes", status=201)
async def note_add(request, data: NoteAddIn):
    return await run_operation(request, services.notes.add_note, data)


@bind(router, "whatsapp_inbox.note.delete", "/whatsapp_inbox/notes/delete")
async def note_delete(request, data: NoteRefIn):
    return await run_operation(request, services.notes.delete_note, data)


# Templates, channel and team


@bind(router, "whatsapp_inbox.template.list", "/whatsapp_inbox/templates")
async def template_list(request, params: Query[TemplateListIn]):
    return await run_operation(request, queries.templates.list_templates, params)


@bind(router, "whatsapp_inbox.template.detail", "/whatsapp_inbox/templates/detail")
async def template_detail(request, params: Query[TemplateRefIn]):
    return await run_operation(request, queries.templates.template_detail, params)


@bind(router, "whatsapp_inbox.channel.get", "/whatsapp_inbox/channel")
async def channel_get(request):
    return await run_operation(request, queries.channel.channel_get)


@bind(router, "whatsapp_inbox.channel.prepare", "/whatsapp_inbox/channel/prepare")
async def channel_prepare(request):
    return await run_operation(request, services.channel.prepare_connect)


@bind(router, "whatsapp_inbox.channel.connect", "/whatsapp_inbox/channel/connect")
async def channel_connect(request, data: ChannelConnectIn):
    return await run_operation(request, services.channel.connect_number, data)


@bind(router, "whatsapp_inbox.channel.disconnect", "/whatsapp_inbox/channel/disconnect")
async def channel_disconnect(request):
    return await run_operation(request, services.channel.disconnect_number)


@bind(router, "whatsapp_inbox.settings.get", "/whatsapp_inbox/settings")
async def settings_get(request):
    return await run_operation(request, queries.settings.settings_get)


@bind(router, "whatsapp_inbox.settings.update", "/whatsapp_inbox/settings")
async def settings_update(request, data: SettingsUpdateIn):
    return await run_operation(request, services.settings.settings_update, data)


@bind(router, "whatsapp_inbox.agent.list", "/whatsapp_inbox/agents")
async def agent_list(request, params: Query[AgentListIn]):
    return await run_operation(request, queries.agents.list_agents, params)


@bind(
    router, "whatsapp_inbox.template.create", "/whatsapp_inbox/templates", status=201,
    description="Creates a WhatsApp message template (name, language, utility or marketing, header, text with {{1}}… "
    "and an example of each, footer, buttons) and sends it to Meta for review. submit_key is new for each save and the "
    "same on a retry: it is registered once.",
)
async def template_create(request, data: TemplateCreateIn):
    return await run_operation(request, services.templates.create_template, data)


@bind(
    router, "whatsapp_inbox.template_sample.upload", "/whatsapp_inbox/templates/samples", status=201,
    description="Keeps the file of a WhatsApp template's header (a JPEG or PNG photo up to 5 MB, an MP4 video up to "
    "16 MB or a PDF up to 25 MB) and answers its id, to give as header_sample when creating or changing the template: "
    "Meta reviews the template with it.",
)
@decorate_view(accept_body_up_to(MAX_SAMPLE_BODY))
async def template_upload_sample(request, data: TemplateSampleUploadIn):
    return await run_operation(request, services.template_samples.upload_sample, data)


@bind(router, "whatsapp_inbox.template_sample.detail", "/whatsapp_inbox/templates/samples/detail")
async def template_sample_detail(request, params: Query[TemplateSampleRefIn]):
    return await run_operation(request, queries.template_samples.template_sample_detail, params)


@bind(router, "whatsapp_inbox.template.update", "/whatsapp_inbox/templates/update")
async def template_update(request, data: TemplateUpdateIn):
    return await run_operation(request, services.templates.update_template, data)


@bind(router, "whatsapp_inbox.template.retry", "/whatsapp_inbox/templates/retry")
async def template_retry(request, data: TemplateRefIn):
    return await run_operation(request, services.templates.retry_template, data)


@bind(router, "whatsapp_inbox.template.delete", "/whatsapp_inbox/templates/delete")
async def template_delete(request, data: TemplateRefIn):
    return await run_operation(request, services.templates.delete_template, data)
