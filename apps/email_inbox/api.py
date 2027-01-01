"""Ninja routes of the email inbox: each route calls exactly one operation and holds no logic.

No path parameters: ids travel in the input (query string on GET, body on POST), because a route takes one parameter,
the operation's input.
"""

from live.ninja import bind, run_operation
from ninja import Query, Router
from ninja.decorators import decorate_view

from apps.email_inbox import queries, services
from apps.email_inbox.schemas.accounts import (
    EmailAccountAccessIn,
    EmailAccountConnectIn,
    EmailAccountDiscoverIn,
    EmailAccountListIn,
    EmailAccountRefIn,
    EmailAccountUpdateIn,
    EmailAgentListIn,
)
from apps.email_inbox.schemas.attachments import AttachmentFetchIn
from apps.email_inbox.schemas.drafts import (
    DraftListIn,
    DraftRefIn,
    DraftSaveIn,
    DraftScheduleIn,
    DraftSendIn,
    ForConversationIn,
)
from apps.email_inbox.schemas.conversations import (
    AssignIn,
    ConversationListIn,
    ConversationRefIn,
    LinkCustomerIn,
    MoveIn,
    SetStatusIn,
)
from apps.email_inbox.schemas.messages import MessageListIn, MessageRefIn, MoveBackIn
from apps.email_inbox.schemas.microsoft import MicrosoftConnectIn, MicrosoftSignInIn
from apps.email_inbox.schemas.notes import NoteAddIn, NoteListIn, NoteRefIn
from apps.email_inbox.schemas.sending import MAX_SEND_BODY, RetryIn, SendIn
from base.request_body import accept_body_up_to


router = Router(tags=["email_inbox"])


# Accounts


@bind(router, "email_inbox.account.list", "/email_inbox/accounts")
async def account_list(request, params: Query[EmailAccountListIn]):
    return await run_operation(request, queries.accounts.list_accounts, params)


@bind(router, "email_inbox.account.discover", "/email_inbox/accounts/discover")
async def account_discover(request, data: EmailAccountDiscoverIn):
    return await run_operation(request, services.accounts.discover, data)


@bind(router, "email_inbox.account.connect", "/email_inbox/accounts/connect")
async def account_connect(request, data: EmailAccountConnectIn):
    return await run_operation(request, services.accounts.connect, data)


@bind(router, "email_inbox.account.update", "/email_inbox/accounts/update")
async def account_update(request, data: EmailAccountUpdateIn):
    return await run_operation(request, services.accounts.update, data)


@bind(router, "email_inbox.account.microsoft_sign_in", "/email_inbox/accounts/microsoft/sign-in")
async def account_microsoft_sign_in(request, data: MicrosoftSignInIn):
    return await run_operation(request, services.microsoft.microsoft_sign_in, data)


@bind(router, "email_inbox.account.microsoft_connect", "/email_inbox/accounts/microsoft/connect")
async def account_microsoft_connect(request, data: MicrosoftConnectIn):
    return await run_operation(request, services.microsoft.microsoft_connect, data)


@bind(router, "email_inbox.account.set_access", "/email_inbox/accounts/access")
async def account_access(request, data: EmailAccountAccessIn):
    return await run_operation(request, services.accounts.set_access, data)


@bind(router, "email_inbox.account.disconnect", "/email_inbox/accounts/disconnect")
async def account_disconnect(request, data: EmailAccountRefIn):
    return await run_operation(request, services.accounts.disconnect, data)


@bind(router, "email_inbox.agent.list", "/email_inbox/agents")
async def agent_list(request, params: Query[EmailAgentListIn]):
    return await run_operation(request, queries.accounts.list_agents, params)


# Sending


@bind(
    router, "email_inbox.message.send", "/email_inbox/messages/send", status=201,
    description="Sends an email from one of the business's accounts: a reply in a conversation or a new email, with "
    "its files.\n\nA reply gives conversation_id; a new email gives account_id, its recipients and its subject, and "
    "starts a conversation of its own. It really goes out, once per send_key: the same key on a retry never sends "
    "twice.",
)
@decorate_view(accept_body_up_to(MAX_SEND_BODY))
async def message_send(request, data: SendIn):
    return await run_operation(request, services.sending.send_message, data)


@bind(
    router, "email_inbox.message.retry", "/email_inbox/messages/retry",
    description="Sends again an email sent from the Hub that did not leave: it goes back to the queue. One that left, "
    "or that did not start in the Hub, is refused.",
)
async def message_retry(request, data: RetryIn):
    return await run_operation(request, services.sending.retry_message, data)


@bind(router, "email_inbox.message.move_to_new", "/email_inbox/messages/move-to-new")
async def message_move_to_new(request, data: MessageRefIn):
    return await run_operation(request, services.splitting.move_to_new, data)


@bind(router, "email_inbox.message.move_back", "/email_inbox/messages/move-back")
async def message_move_back(request, data: MoveBackIn):
    return await run_operation(request, services.splitting.move_back, data)


# Conversations


@bind(
    router, "email_inbox.conversation.list", "/email_inbox/conversations",
    description="Lists the email conversations of the accounts one has access to, latest activity first, by account "
    "and view.\n\nSearchable by contact, subject or text, and filtered by status, assignment, unread, customer card, "
    "awaiting a reply or received since a day. Each page also brings the unread conversations of every account, per "
    "view.",
)
async def conversation_list(request, params: Query[ConversationListIn]):
    return await run_operation(request, queries.conversations.list_conversations, params)


@bind(
    router, "email_inbox.conversation.detail", "/email_inbox/conversations/detail",
    description="One email conversation, named by its id, its contact, its customer card or its subject: its account, "
    "its customer card, who has it, its status and its view.",
)
async def conversation_detail(request, params: Query[ConversationRefIn]):
    return await run_operation(request, queries.conversations.conversation_detail, params)


@bind(router, "email_inbox.conversation.mark_read", "/email_inbox/conversations/read")
async def conversation_mark_read(request, data: ConversationRefIn):
    return await run_operation(request, services.conversations.mark_read, data)


@bind(router, "email_inbox.conversation.assign", "/email_inbox/conversations/assign")
async def conversation_assign(request, data: AssignIn):
    return await run_operation(request, services.conversations.assign, data)


@bind(router, "email_inbox.conversation.set_status", "/email_inbox/conversations/status")
async def conversation_set_status(request, data: SetStatusIn):
    return await run_operation(request, services.conversations.set_status, data)


@bind(router, "email_inbox.conversation.move", "/email_inbox/conversations/move")
async def conversation_move(request, data: MoveIn):
    return await run_operation(request, services.conversations.move, data)


@bind(router, "email_inbox.conversation.link_customer", "/email_inbox/conversations/customer")
async def conversation_link_customer(request, data: LinkCustomerIn):
    return await run_operation(request, services.conversations.link_customer, data)


@bind(
    router, "email_inbox.message.list", "/email_inbox/messages",
    description="Lists the emails of an email conversation, named by its id, contact or subject, newest first.\n\n"
    "Each one brings who sent it, to whom and when, its text, its files and, for one sent from the Hub, whether it "
    "went out.",
)
async def message_list(request, params: Query[MessageListIn]):
    return await run_operation(request, queries.messages.list_messages, params)


@bind(router, "email_inbox.note.list", "/email_inbox/notes")
async def note_list(request, params: Query[NoteListIn]):
    return await run_operation(request, queries.notes.list_notes, params)


@bind(router, "email_inbox.note.add", "/email_inbox/notes", status=201)
async def note_add(request, data: NoteAddIn):
    return await run_operation(request, services.notes.add_note, data)


@bind(router, "email_inbox.note.delete", "/email_inbox/notes/delete")
async def note_delete(request, data: NoteRefIn):
    return await run_operation(request, services.notes.delete_note, data)


# Reading


@bind(router, "email_inbox.account.refresh", "/email_inbox/accounts/refresh")
async def account_refresh(request):
    return await run_operation(request, services.sync.refresh)


# Attachments


@bind(router, "email_inbox.attachment.fetch", "/email_inbox/attachments/fetch")
async def attachment_fetch(request, data: AttachmentFetchIn):
    return await run_operation(request, services.attachments.fetch, data)


# Drafts


@bind(router, "email_inbox.draft.list", "/email_inbox/drafts")
async def draft_list(request, params: Query[DraftListIn]):
    return await run_operation(request, queries.drafts.list_drafts, params)


@bind(router, "email_inbox.draft.get", "/email_inbox/drafts/detail")
async def draft_get(request, params: Query[DraftRefIn]):
    return await run_operation(request, queries.drafts.get_draft, params)


@bind(router, "email_inbox.draft.for_conversation", "/email_inbox/drafts/conversation")
async def draft_for_conversation(request, params: Query[ForConversationIn]):
    return await run_operation(request, queries.drafts.for_conversation, params)


@bind(router, "email_inbox.draft.save", "/email_inbox/drafts/save")
@decorate_view(accept_body_up_to(MAX_SEND_BODY))
async def draft_save(request, data: DraftSaveIn):
    return await run_operation(request, services.drafts.save_draft, data)


@bind(router, "email_inbox.draft.discard", "/email_inbox/drafts/discard")
async def draft_discard(request, data: DraftRefIn):
    return await run_operation(request, services.drafts.discard_draft, data)


@bind(router, "email_inbox.draft.take", "/email_inbox/drafts/take")
async def draft_take(request, data: DraftRefIn):
    return await run_operation(request, services.drafts.take_draft, data)


@bind(router, "email_inbox.draft.send", "/email_inbox/drafts/send")
async def draft_send(request, data: DraftSendIn):
    return await run_operation(request, services.draft_sending.send_draft, data)


@bind(router, "email_inbox.draft.cancel_send", "/email_inbox/drafts/cancel")
async def draft_cancel_send(request, data: DraftRefIn):
    return await run_operation(request, services.draft_sending.cancel_send, data)


@bind(router, "email_inbox.draft.send_now", "/email_inbox/drafts/send-now")
async def draft_send_now(request, data: DraftSendIn):
    return await run_operation(request, services.draft_sending.send_now, data)


@bind(router, "email_inbox.draft.schedule", "/email_inbox/drafts/schedule")
async def draft_schedule(request, data: DraftScheduleIn):
    return await run_operation(request, services.draft_sending.schedule, data)
