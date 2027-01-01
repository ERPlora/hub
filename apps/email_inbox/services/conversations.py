"""The team's work on a conversation: read it (EMAIL_INBOX-F09), move it between «Important» and «Other» (F07),
assign it (F15), change its status (F16) and join it to a customer card (F18). None of them touches the mailbox."""

import pydantic
from django.utils import timezone
from live.context import OperationContext
from live.errors import InvalidPayload
from live.ninja import field_message
from live.operations import get, operation
from live.outbox import record_event

from apps.customer.models import Customer
from apps.customer.queries.reads import find_customer
from apps.email_inbox import events
from apps.email_inbox.models import Conversation, Message, SenderRule
from apps.email_inbox.queries import access
from apps.email_inbox.queries.conversations import contact_shown, conversation_out, find_conversation
from apps.email_inbox.schemas.conversations import (
    AssignIn,
    ConversationOut,
    ConversationRefIn,
    LinkCustomerIn,
    MoveIn,
    SetStatusIn,
)
from base.services.assignees import assignee, check_assignment, give
from base.services.sessions import acting_hub_user


def _save(conversation: Conversation, *fields: str) -> None:
    conversation.save(update_fields=[*fields, "updated_at"])


def _told(ctx: OperationContext, name: str, conversation: Conversation, **more) -> None:
    record_event(ctx, name, {"id": str(conversation.id), "account_id": str(conversation.account_id), **more})


@operation(
    "email_inbox.conversation.mark_read",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="email_inbox.view",
    input=ConversationRefIn,
    output=ConversationOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "mark Ana's email as read",
                "clear the unread emails of the Reformas Lema thread",
                "I've read the kitchen quote email, mark it read",
            ),
            "es": (
                "da por leído el correo de Ana",
                "quita el sin leer del hilo de Reformas Lema",
                "ya he leído el correo del presupuesto, márcalo como leído",
            ),
        },
        "description": "Clears the unread emails of an email conversation for the whole team, as read. The mailbox "
        "does not change.",
        "risk": "normal",
        "check": "email_inbox.conversation.find",
    },
)
def mark_read(ctx: OperationContext, data: ConversationRefIn) -> dict:
    """Clears the unread emails of an email conversation for the whole team, as read. The mailbox does not change."""
    conversation = find_conversation(ctx, data.id, data.conversation, lock=True)
    if conversation.unread_count:
        conversation.unread_count = 0
        _save(conversation, "unread_count")
        _told(ctx, events.CONVERSATION_READ, conversation)
    return conversation_out(ctx, conversation)


@operation(
    "email_inbox.conversation.assign",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="email_inbox.reply",
    input=AssignIn,
    output=ConversationOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "assign Ana's email to Luis",
                "I'll take the email conversation with Reformas Lema",
                "unassign the kitchen quote email thread",
            ),
            "es": (
                "asigna a Luis el correo de Reformas Lema",
                "me quedo yo con el correo de Ana",
                "quita la asignación del hilo de correo del presupuesto",
            ),
        },
        "description": "Assigns an email conversation to a person of the team with access to its account («assign "
        "Ana's email to Luis», «take it»: assignee me), or to nobody. Only managers assign somebody else or take it "
        "from somebody; «only if unassigned» never takes it from anybody.",
        "risk": "normal",
        "check": ("email_inbox.conversation.find", "email_inbox.conversation.assignee"),
    },
)
def assign(ctx: OperationContext, data: AssignIn) -> dict:
    """Assigns an email conversation to a person of the team with access to its account, to the caller or to nobody.

    Without the permission to assign, one only takes a free conversation or lets one's own go; with
    only_if_unassigned it is refused instead of taken from somebody else.
    """
    conversation = find_conversation(ctx, data.id, data.conversation, lock=True)
    person = assignee(ctx, assignee_id=data.assignee_id, reference=data.assignee, unassign=data.unassign)
    if person is not None:
        access.refuse_without_access(conversation.account, person)
    target = None if person is None else person.pk
    check_assignment(ctx, conversation, target, inbox="email_inbox", only_if_unassigned=data.only_if_unassigned)
    if conversation.assigned_to_id != target:
        _save(conversation, *give(ctx, conversation, person, at=timezone.now()))
        _told(ctx, events.ASSIGNED, conversation, assigned_to_id=None if target is None else str(target))
    return conversation_out(ctx, conversation)


@operation(
    "email_inbox.conversation.set_status",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="email_inbox.reply",
    input=SetStatusIn,
    output=ConversationOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "close the email conversation with Ana",
                "set the Reformas Lema email thread to pending",
                "reopen the kitchen quote email",
            ),
            "es": (
                "cierra la conversación de correo con Ana",
                "deja pendiente el correo de Reformas Lema",
                "reabre el correo del presupuesto de la cocina",
            ),
        },
        "description": "Marks an email conversation open, pending (until the other side answers) or closed (done); a new "
        "email from the other side opens it again.",
        "risk": "normal",
        "check": "email_inbox.conversation.find",
    },
)
def set_status(ctx: OperationContext, data: SetStatusIn) -> dict:
    """Marks an email conversation open, pending (until the other side answers) or closed (done).

    A new email from the other side opens it again.
    """
    conversation = find_conversation(ctx, data.id, data.conversation, lock=True)
    if conversation.status != data.status:
        conversation.status = data.status
        _save(conversation, "status")
        _told(ctx, events.STATUS_CHANGED, conversation, status=data.status)
    return conversation_out(ctx, conversation)


def _sender(conversation: Conversation) -> str:
    """Who sends the conversation's emails, as a sender's view is kept: the address of its other side's latest email,
    else its contact, lowercased."""
    latest = (
        Message.objects.filter(conversation=conversation, direction=Message.Direction.INBOUND)
        .exclude(from_address="")
        .order_by("-sent_at", "-id")
        .values_list("from_address", flat=True)
        .first()
    )
    return (latest or conversation.contact_address).strip().lower()


@operation(
    "email_inbox.conversation.move",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="email_inbox.reply",
    input=MoveIn,
    output=ConversationOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "move the shop's newsletter email to other",
                "Ana's email is important, move it back",
                "always send the emails from Tienda to other",
            ),
            "es": (
                "mueve a otros el correo del boletín de la tienda",
                "el correo de Ana es importante, pásalo a importantes",
                "manda siempre a otros los correos de la Tienda",
            ),
        },
        "description": "Moves an email conversation to important or other; «always» does the same with the sender's "
        "next emails to that account.",
        "risk": "normal",
        "check": "email_inbox.conversation.find",
    },
)
def move(ctx: OperationContext, data: MoveIn) -> dict:
    """Moves an email conversation to important or other.

    With always, the sender's next emails to that account go to the same view. The mailbox does not change.
    """
    conversation = find_conversation(ctx, data.id, data.conversation, lock=True)
    if data.always:
        SenderRule.objects.update_or_create(
            account=conversation.account,
            sender=_sender(conversation),
            defaults={"view": data.view, "created_by": acting_hub_user(ctx)},
        )
    if conversation.view != data.view:
        conversation.view = data.view
        _save(conversation, "view")
        _told(ctx, events.MOVED, conversation, view=data.view)
    return conversation_out(ctx, conversation)


def _created_card(ctx: OperationContext, conversation: Conversation) -> Customer:
    """A card made by Customers with the sender's name (their address, masked to whoever does not see it, when they
    gave none) and their address, from email; Customers' reasons, on their fields, when it refuses."""
    create = get("customer.customer.create")
    try:
        data = create.input.model_validate(
            {
                "name": contact_shown(ctx, conversation.contact_name, conversation.contact_address),
                "email": conversation.contact_address,
                "source": "email",
            }
        )
    except pydantic.ValidationError as exc:
        fields = {str(error["loc"][0]): field_message(error) for error in reversed(exc.errors())}
        raise InvalidPayload(next(iter(fields.values())), fields=fields) from exc
    return Customer.objects.get(pk=create(ctx, data).id)


@operation(
    "email_inbox.conversation.link_customer",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="email_inbox.reply",
    input=LinkCustomerIn,
    output=ConversationOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "link Ana's email to her customer card",
                "create the customer card from the Reformas Lema email",
                "unlink the customer from the kitchen quote email",
            ),
            "es": (
                "une el correo de Ana a su ficha de cliente",
                "crea la ficha de cliente desde el correo de Reformas Lema",
                "quita la ficha de cliente del correo del presupuesto",
            ),
        },
        "description": "Joins an email conversation to a customer card (by id or by the card's name, phone or email), "
        "creates the card from the sender's name and address, or takes the card off.",
        "risk": "normal",
        "check": ("email_inbox.conversation.customer", "email_inbox.conversation.find"),
    },
)
def link_customer(ctx: OperationContext, data: LinkCustomerIn) -> dict:
    """Joins an email conversation to a customer card, found by its id or by its name, phone or email, or takes it off.

    With create, it makes the card from the sender's name and address and joins it.
    """
    # The card is locked before the conversation, as Customers' writes and the admin's «Delete» lock it.
    chosen = None if data.unlink or data.create else find_customer(ctx, data.customer_id, data.customer, lock=True)
    conversation = find_conversation(ctx, data.id, data.conversation, lock=True)
    card = _created_card(ctx, conversation) if data.create else chosen
    if conversation.customer_id != (card.id if card else None):
        conversation.customer = card
        _save(conversation, "customer")
        _told(ctx, events.CUSTOMER_LINKED, conversation, customer_id=str(card.id) if card else None)
    return conversation_out(ctx, conversation)
