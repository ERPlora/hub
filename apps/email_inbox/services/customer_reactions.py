"""Reactions to Customers (``events.py``): a card made, corrected or brought back claims the conversations of its
address (EMAIL_INBOX-F08), a merged card hands them to the one that stays (F22), a deleted card lets them go and an
erased card erases them (F21). Each fills only an empty link and changes nothing when repeated."""

from django.db.models import Q
from live.context import OperationContext
from live.operations import operation
from live.outbox import record_event

from apps.customer.models import Customer
from apps.customer.queries.reads import only_card_with_email
from apps.customer.services.writes import lock_customers
from apps.email_inbox import events
from apps.email_inbox.models import Conversation
from apps.email_inbox.queries.sync import RECEIVE
from apps.email_inbox.schemas.customer_reactions import CustomerEventIn, MergedEventIn, ReactionOut

from .storing import link_to_card, locked_cards_of, set_card


@operation(
    "email_inbox.conversation.claim_for_customer",
    kind="command",
    permission=RECEIVE,
    input=CustomerEventIn,
    output=ReactionOut,
    ai={
        "description": "Not an assistant tool (customer.customer.created/updated/restored): joins the conversations of "
        "the card's address that have no live card to it, when no other live card has that address.",
        "risk": "high",
    },
)
def claim_for_customer(ctx: OperationContext, data: CustomerEventIn) -> dict:
    # The card before its address's conversations; one deleted meanwhile claims nothing.
    if not lock_customers([data.id]):
        return {"count": 0}
    card = Customer.objects.live().filter(pk=data.id).first()
    if card is None or not card.email.strip() or only_card_with_email(card.email) != card.id:
        return {"count": 0}
    rows = Conversation.objects.select_for_update(of=("self",)).filter(
        Q(customer__isnull=True) | Q(customer__deleted_at__isnull=False),
        contact_key=card.email.strip().lower(),
    )
    return {"count": sum(link_to_card(ctx, conversation, card.id) for conversation in rows)}


@operation(
    "email_inbox.conversation.move_customer",
    kind="command",
    permission=RECEIVE,
    input=MergedEventIn,
    output=ReactionOut,
    ai={
        "description": "Not an assistant tool (customer.customer.merged): the conversations of the absorbed card "
        "follow the card that stays.",
        "risk": "high",
    },
)
def move_customer(ctx: OperationContext, data: MergedEventIn) -> dict:
    # The card that stays before the conversations that move to it; one deleted meanwhile takes nothing.
    if data.id == data.absorbed_id or not lock_customers([data.id]):
        return {"count": 0}
    rows = list(Conversation.objects.select_for_update().filter(customer_id=data.absorbed_id))
    for conversation in rows:
        set_card(ctx, conversation, data.id)
    return {"count": len(rows)}


@operation(
    "email_inbox.conversation.release_customer",
    kind="command",
    permission=RECEIVE,
    input=CustomerEventIn,
    output=ReactionOut,
    ai={
        "description": "Not an assistant tool (customer.customer.deleted): the conversations of the deleted card are "
        "left without it, and another live card of their address, if there is exactly one, claims them.",
        "risk": "high",
    },
)
def release_customer(ctx: OperationContext, data: CustomerEventIn) -> dict:
    addresses = Conversation.objects.filter(customer_id=data.id).values_list("contact_key", flat=True)
    claims = locked_cards_of(set(addresses))
    rows = list(Conversation.objects.select_for_update().filter(customer_id=data.id))
    for conversation in rows:
        set_card(ctx, conversation, None)
        link_to_card(ctx, conversation, claims.get(conversation.contact_key))
    return {"count": len(rows)}


@operation(
    "email_inbox.conversation.erase_for_customer",
    kind="command",
    permission=RECEIVE,
    input=CustomerEventIn,
    output=ReactionOut,
    ai={
        "description": "Not an assistant tool (customer.customer.erased): erases from the Hub every conversation of "
        "the erased card, with its emails and notes; the mailbox keeps the emails.",
        "risk": "high",
    },
)
def erase_for_customer(ctx: OperationContext, data: CustomerEventIn) -> dict:
    rows = list(Conversation.objects.select_for_update().filter(customer_id=data.id))
    for conversation in rows:
        record_event(ctx, events.ERASED, {"id": str(conversation.id), "account_id": str(conversation.account_id)})
        conversation.delete()
    return {"count": len(rows)}

