"""What a write of the email inbox takes by the words a person said, found as that write finds it (BASE-F97): the
conversation, the person of the team it goes to and the customer card it is joined to. The assistant's card names what
each one finds, and the write checks them with the same read before its card: words several records fit, or none, draw
no card and the model asks which one. No tool and no route: each read takes its data by the names its writes give
them."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.customer.queries.said import said_customer
from apps.email_inbox.queries.access import refuse_without_access
from apps.email_inbox.queries.conversations import display_name, find_conversation
from apps.email_inbox.schemas.said import (
    AssigneeSaidIn,
    ConversationFoundOut,
    ConversationSaidIn,
    CustomerSaidIn,
    FoundOut,
)
from base.permissions import require_any
from base.queries.people import by_shown_name, team
from base.services.assignees import said_assignee

#: What the writes on a conversation ask for: marking it read, to read conversations; moving, assigning, its status, a
#: note and its card, to reply. Its read asks for any of them.
ON_A_CONVERSATION = ("email_inbox.view", "email_inbox.reply")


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
