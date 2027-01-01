"""Reactions to Customers (events.py): a card made, merged (WHATSAPP_INBOX-F12), deleted or
erased (F11) takes, moves, lets go or erases the conversations of its number."""

from django.db.models import Q
from live.confirm import Confirm
from live.context import OperationContext
from live.operations import operation
from live.outbox import record_event

from apps.customer.models import Customer
from apps.customer.services.writes import lock_customers
from apps.whatsapp_inbox import events
from apps.whatsapp_inbox.models.conversations import Conversation
from apps.whatsapp_inbox.queries.reads import RECEIVE, live_conversations
from apps.whatsapp_inbox.schemas.customer_reactions import CustomerEventIn, MergedEventIn, ReactionOut

from .erasing import _erase
from .writes import _link_by_phone, _locked_cards_of, _only_card_of, _save


@operation(
    "whatsapp_inbox.conversation.claim_for_customer",
    kind="command",
    permission=RECEIVE,
    input=CustomerEventIn,
    output=ReactionOut,
)
def claim_for_customer(ctx: OperationContext, data: CustomerEventIn) -> dict:
    """Joins the conversations of a customer card's number that have no live card to it, when no other live card has
    that number."""
    # The card before its number's conversations (``_locked_cards_of``); one the Hub admin deleted claims nothing.
    if not lock_customers([data.id]):
        return {"count": 0}
    card = Customer.objects.live().filter(pk=data.id).first()
    if card is None or not card.phone or _only_card_of(card.phone) != card.id:
        return {"count": 0}
    rows = list(
        live_conversations()
        .select_for_update(of=("self",))
        .filter(
            Q(customer__isnull=True) | Q(customer__deleted_at__isnull=False),
            phone=card.phone,
        )
    )
    for conversation in rows:
        conversation.customer = card
        _save(conversation, "customer")
        record_event(
            ctx,
            events.CUSTOMER_LINKED,
            {"id": str(conversation.id), "customer_id": str(card.id)},
        )
    return {"count": len(rows)}


@operation(
    "whatsapp_inbox.conversation.move_customer",
    kind="command",
    permission=RECEIVE,
    input=MergedEventIn,
    output=ReactionOut,
)
def move_customer(ctx: OperationContext, data: MergedEventIn) -> dict:
    """Moves the conversations of a merged customer card to the card that stays."""
    # The card that stays before the conversations that move to it; one the Hub admin deleted takes nothing.
    if data.id == data.absorbed_id or not lock_customers([data.id]):
        return {"count": 0}
    rows = list(
        Conversation.objects.select_for_update().filter(customer_id=data.absorbed_id)
    )
    for conversation in rows:
        conversation.customer_id = data.id
        _save(conversation, "customer")
        record_event(
            ctx,
            events.CUSTOMER_LINKED,
            {"id": str(conversation.id), "customer_id": str(data.id)},
        )
    return {"count": len(rows)}


@operation(
    "whatsapp_inbox.conversation.release_customer",
    kind="command",
    permission=RECEIVE,
    input=CustomerEventIn,
    output=ReactionOut,
)
def release_customer(ctx: OperationContext, data: CustomerEventIn) -> dict:
    """Leaves the conversations of a deleted customer card without it; another live card of their number, if there is
    exactly one, claims them."""
    phones = live_conversations().filter(customer_id=data.id).values_list("phone", flat=True)
    claims = _locked_cards_of(sorted(set(phones)))
    rows = list(live_conversations().select_for_update().filter(customer_id=data.id))
    for conversation in rows:
        conversation.customer = None
        _save(conversation, "customer")
        record_event(
            ctx,
            events.CUSTOMER_LINKED,
            {"id": str(conversation.id), "customer_id": None},
        )
        _link_by_phone(ctx, conversation, claims.get(conversation.phone))
    return {"count": len(rows)}


@operation(
    "whatsapp_inbox.conversation.erase_for_customer",
    kind="command",
    permission=RECEIVE,
    input=CustomerEventIn,
    output=ReactionOut,
    confirm=Confirm(risk="high"),
)
def erase_for_customer(ctx: OperationContext, data: CustomerEventIn) -> dict:
    """Erases every conversation of an erased customer, as erasing a number does, here and at erplora.com."""
    rows = list(live_conversations().select_for_update().filter(customer_id=data.id))
    for conversation in rows:
        _erase(ctx, conversation)
    return {"count": len(rows)}
