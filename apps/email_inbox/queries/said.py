"""What a write of the email inbox takes by the words a person said, found as that write finds it (BASE-F97): the
conversation, the person of the team it goes to and the customer card it is joined to; and the email a move takes. The assistant's card names what
each one finds, and the write checks them with the same read before its card: words several records fit, or none, draw
no card and the model asks which one. No tool and no route: each read takes its data by the names its writes give
them."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, NotFound
from live.operations import INTERNAL, operation

from apps.customer.queries.said import said_customer
from apps.email_inbox.models import Conversation, Message
from apps.email_inbox.queries import access
from apps.email_inbox.queries.access import refuse_without_access
from apps.email_inbox.queries.conversations import display_name, find_conversation
from apps.email_inbox.queries.messages import from_name
from apps.email_inbox.schemas.messages import MessageRefIn
from apps.email_inbox.schemas.said import (
    AssigneeSaidIn,
    ConversationFoundOut,
    ConversationSaidIn,
    CustomerSaidIn,
    EmailFoundOut,
    EmailSaidIn,
    FoundOut,
)
from base.assistant.cards import moment
from base.permissions import require_any
from base.queries.people import by_shown_name, team
from base.services.assignees import said_assignee

#: What the writes on a conversation ask for: marking it read, to read conversations; moving, assigning, its status, a
#: note and its card, to reply. Its read asks for any of them.
ON_A_CONVERSATION = ("email_inbox.view", "email_inbox.reply")

ONLY_EMAIL_CODE = "email_inbox.only_email"
ONLY_EMAIL = _("This is the only email of its conversation.")


@operation(
    "email_inbox.conversation.find",
    kind="query",
    permission=None,  # any of ON_A_CONVERSATION, checked below: no more than the writes it checks ask for
    input=ConversationSaidIn,
    output=ConversationFoundOut,
    ai=INTERNAL,
)
def find_said_conversation(ctx: OperationContext, data: ConversationSaidIn) -> dict:
    """The conversation a write acts on, among the accounts the caller reaches: by its id, else the one the words
    name."""
    require_any(ctx, ON_A_CONVERSATION)
    conversation = find_conversation(ctx, data.id, data.conversation)
    return {"id": conversation.id, "display_name": display_name(ctx, conversation)}


@operation(
    "email_inbox.conversation.assignee",
    kind="query",
    permission="email_inbox.reply",
    input=AssigneeSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_assignee(ctx: OperationContext, data: AssigneeSaidIn) -> dict:
    """The person of the team a conversation goes to, as assigning finds them: by id, as a colleague calls them, or
    «me» by the caller's own row, which a read never makes; nobody when nobody is said (to unassign it). With the
    conversation said, someone without access to its account is refused, as assigning refuses them."""
    found = said_assignee(ctx, data.assignee_id, data.assignee)
    if found["id"] is not None and (data.id is not None or data.conversation):
        conversation = find_conversation(ctx, data.id, data.conversation)
        refuse_without_access(conversation.account, by_shown_name(team(ctx)).get(pk=found["id"]))
    return found


@operation(
    "email_inbox.conversation.customer",
    kind="query",
    permission="email_inbox.reply",
    input=CustomerSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_customer(ctx: OperationContext, data: CustomerSaidIn) -> dict:
    """The customer card a conversation is joined to, as joining finds it: with the inbox's permission to reply, since
    joining takes the card itself, not through Customers; none to unlink, to make one or when none is said."""
    return said_customer(ctx, data.customer_id, data.customer)


def refuse_the_only_email(conversation: Conversation) -> None:
    """Refuse moving the only email of ``conversation`` to one of its own, which it already has."""
    if conversation.messages.count() == 1:
        raise Conflict(str(ONLY_EMAIL), code=ONLY_EMAIL_CODE)


def refuse_another_account(message: Message, target: Conversation) -> None:
    """Refuse putting ``message`` in ``target`` when it is of another account."""
    if target.account_id != message.account_id:
        raise NotFound(str(access.NO_ACCESS), code=access.NO_ACCESS_CODE)


def _email_found(ctx: OperationContext, message: Message) -> dict:
    sent = moment(message.sent_at.isoformat(), "date-time", ctx.language)
    named = f"{from_name(ctx, message)}, {sent}"
    return {"id": message.id, "name": f"{named}: {message.subject}" if message.subject else named}


@operation(
    "email_inbox.message.find",
    kind="query",
    permission="email_inbox.reply",
    input=EmailSaidIn,
    output=EmailFoundOut,
    ai=INTERNAL,
)
def find_said_email(ctx: OperationContext, data: EmailSaidIn) -> dict:
    """The email a move takes, by who sent it, when and its subject, among the accounts the caller reaches; with the
    conversation it would go back to, refused as putting it back refuses it."""
    message = access.message(ctx, data.id)
    if data.conversation_id is not None:
        refuse_another_account(message, access.conversation(ctx, data.conversation_id))
    return _email_found(ctx, message)


@operation(
    "email_inbox.message.find_movable",
    kind="query",
    permission="email_inbox.reply",
    input=MessageRefIn,
    output=EmailFoundOut,
    ai=INTERNAL,
)
def find_movable_email(ctx: OperationContext, data: MessageRefIn) -> dict:
    """The email that would go to a conversation of its own, refused as moving it refuses the only one of its
    conversation."""
    message = access.message(ctx, data.id)
    refuse_the_only_email(message.conversation)
    return _email_found(ctx, message)
