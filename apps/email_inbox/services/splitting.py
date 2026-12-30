"""Moving an email to a conversation of its own (EMAIL_INBOX-F33), as Front and Help Scout split a thread: the email
leaves its conversation for a new one of its account with its other side, open and unassigned, with the same card; «Undo»
puts it back. Only the Hub changes: the mailbox never does. The conversation of what comes later is still decided by its
headers (``storing``): what answers the moved email finds it in its new conversation."""

from live.context import OperationContext
from live.operations import operation
from live.outbox import record_event

from apps.customer.services.writes import lock_card_with_email
from apps.email_inbox import composing, events
from apps.email_inbox.models import Conversation, Draft, Message
from apps.email_inbox.queries import access
from apps.email_inbox.queries.said import refuse_another_account, refuse_the_only_email
from apps.email_inbox.schemas.messages import MessageRefIn, MovedOut, MoveBackIn

from .storing import settle


def _other_side(message: Message) -> tuple[str, str]:
    """Whom a conversation the email starts is with: whom it asks to be answered, or whom the business's went to."""
    if message.direction == Message.Direction.OUTBOUND:
        first = message.to[0] if message.to else {}
        return first.get("name", ""), first.get("address", "")
    return composing.answer_to(message.reply_to, message.from_address, message.from_name)


def _locked(*conversation_ids) -> dict:
    """The conversations ``conversation_ids``, locked always in the same order, and nothing else."""
    rows = Conversation.objects.select_for_update(of=("self",)).filter(pk__in=conversation_ids).order_by("id")
    return {row.pk: row for row in rows.select_related("account")}


def _move(ctx: OperationContext, message: Message, leaving: Conversation, to: Conversation) -> dict:
    """Put ``message`` in ``to`` and say so; both conversations show their emails again. A reply being written in
    ``leaving`` to it answers that conversation's last email instead; ``leaving`` left without emails leaves the inbox."""
    moved = {"id": message.id, "conversation_id": to.pk, "from_conversation_id": leaving.pk}
    Draft.objects.filter(conversation=leaving, answers=message).update(answers=None)
    message.conversation = to
    message.save(update_fields=["conversation"])
    settle(ctx, to)
    settle(ctx, leaving)
    payload = {
        "id": str(message.id),
        "conversation_id": str(to.pk),
        "from_conversation_id": str(leaving.pk),
        "account_id": str(message.account_id),
    }
    record_event(ctx, events.MESSAGE_MOVED, payload)
    return moved


@operation(
    "email_inbox.message.move_to_new",
    kind="command",
    permission="email_inbox.reply",
    input=MessageRefIn,
    output=MovedOut,
    ai={
        "description": "Moves one email out of its conversation into a new one of its own, open and unassigned, when it "
        "is about another matter. It takes the email's id, from the emails of the conversation. The mailbox does not "
        "change, and moving it back undoes it.",
        "risk": "normal",
        "check": "email_inbox.message.find_movable",
    },
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
)
def move_to_new(ctx: OperationContext, data: MessageRefIn) -> dict:
    """The card of its other side is locked first, as the reading of a mailbox locks it before its emails and their
    conversations: neither waits for the other."""
    name, address = _other_side(access.message(ctx, data.id))
    card = lock_card_with_email(address)
    message = access.message(ctx, data.id, lock=True)
    leaving = _locked(message.conversation_id)[message.conversation_id]
    refuse_the_only_email(leaving)
    same = address.strip().lower() == leaving.contact_key
    new = Conversation.objects.create(
        account=leaving.account,
        contact_address=address,
        contact_name=name,
        subject=message.subject,
        view=leaving.view,
        customer_id=leaving.customer_id if same else card,
    )
    return _move(ctx, message, leaving, new)


@operation(
    "email_inbox.message.move_back",
    kind="command",
    permission="email_inbox.reply",
    input=MoveBackIn,
    output=MovedOut,
    ai={
        "description": "Undoes moving an email to a conversation of its own: puts it back in the one it left. It takes "
        "the email's id and the id of that conversation (from_conversation_id, as moving it answered).",
        "risk": "normal",
        "check": "email_inbox.message.find",
    },
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
)
def move_back(ctx: OperationContext, data: MoveBackIn) -> dict:
    """«Undo» of moving it: back in the conversation it came from, which must be of its account."""
    message = access.message(ctx, data.id, lock=True)
    target = access.conversation(ctx, data.conversation_id)
    refuse_another_account(message, target)
    if target.pk == message.conversation_id:
        return {"id": message.id, "conversation_id": target.pk, "from_conversation_id": target.pk}
    locked = _locked(target.pk, message.conversation_id)
    return _move(ctx, message, locked[message.conversation_id], locked[target.pk])
