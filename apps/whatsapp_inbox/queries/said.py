"""What a write of the WhatsApp inbox takes by the words a person said, found as that write finds it (BASE-F97): the
conversation, the person of the team it goes to and the customer card it is joined to. The assistant's card names what
each one finds, and the write checks them with the same read before its card: words several records fit, or none, draw
no card and the model asks which one. No tool and no route: each read takes its data by the names its writes give
them."""

from live.context import OperationContext
from live.operations import INTERNAL, operation
from live.permissions import refusal

from apps.customer.queries.said import NOTHING_SAID, said_customer
from apps.whatsapp_inbox.queries.conversations import display_name, find_conversation
from apps.whatsapp_inbox.schemas.said import (
    AssigneeSaidIn,
    ConversationFoundOut,
    ConversationSaidIn,
    CustomerSaidIn,
    FoundOut,
)
from base.queries.people import hub_user_of, team_name
from base.services.assignees import assignee

#: What the writes on a conversation ask for: marking it read, to read conversations; answering, noting, assigning,
#: changing its status, flagging it or joining a card, to reply; erasing it, to erase. Its read asks for any of them.
ON_A_CONVERSATION = ("whatsapp_inbox.view", "whatsapp_inbox.reply", "whatsapp_inbox.erase")


@operation(
    "whatsapp_inbox.conversation.find",
    kind="query",
    permission=None,  # any of ON_A_CONVERSATION, checked below: no more than the writes it checks ask for
    input=ConversationSaidIn,
    output=ConversationFoundOut,
    ai=INTERNAL,
)
def find_said_conversation(ctx: OperationContext, data: ConversationSaidIn) -> dict:
    """The conversation a write acts on: by its id, also an erased one, as erasing it again finds it; else the one live
    conversation the words name. None said (a template to a number never written to), none."""
    if not any(ctx.has(permission) for permission in ON_A_CONVERSATION):
        raise refusal(ON_A_CONVERSATION[0])
    if data.id is None and not data.conversation:
        return {"id": None, "display_name": ""}
    conversation = find_conversation(ctx, data.id, data.conversation, live=data.id is None)
    return {"id": conversation.id, "display_name": display_name(ctx, conversation)}


@operation(
    "whatsapp_inbox.conversation.assignee",
    kind="query",
    permission="whatsapp_inbox.reply",
    input=AssigneeSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_assignee(ctx: OperationContext, data: AssigneeSaidIn) -> dict:
    """The person of the team a conversation goes to, as assigning finds them: by id, as a colleague calls them, or
    «me» by the caller's own row, which a read never makes; nobody to unassign or when nobody is said."""
    if data.unassign or (data.assignee_id is None and not data.assignee):
        return NOTHING_SAID
    person = assignee(ctx, assignee_id=data.assignee_id, reference=data.assignee, unassign=False, caller=hub_user_of)
    return {"id": person.pk, "name": team_name(person, person.own_name)}


@operation(
    "whatsapp_inbox.conversation.customer",
    kind="query",
    permission="whatsapp_inbox.reply",
    input=CustomerSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_customer(ctx: OperationContext, data: CustomerSaidIn) -> dict:
    """The customer card a conversation is joined to, as joining finds it: with the inbox's permission to reply, since
    joining takes the card itself, not through Customers; none to unlink, to make one or when none is said."""
    return said_customer(ctx, data.customer_id, data.customer)
