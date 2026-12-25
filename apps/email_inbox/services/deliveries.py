"""Handing an email to its account's servers outside any transaction: the claim, the server and its answer, each in a
transaction of its own; and the worker's task that hands over again what a stopped worker or a silent server left. A
Microsoft account sends through Graph (``graph_deliveries``): Microsoft keeps its sent copy."""

from collections.abc import Callable
from functools import partial
from uuid import UUID

from django.utils import timezone
from live.context import OperationContext, Scope, system_context
from live.operations import INTERNAL, get, operation
from live.outbox import record_event

from apps.email_inbox import composing, events, mailserver, transmit
from apps.email_inbox.credentials import CredentialsUnavailable
from apps.email_inbox.models import Account, Folder, Message
from apps.email_inbox.queries.deliveries import (
    COPY,
    LEASE,
    ON_ITS_WAY,
    RECEIVE,
    SEND,
    due,
    keeps_its_sent,
    retry_after,
    step_of,
)
from apps.email_inbox.schemas.deliveries import ClaimOut, DeliveryRefIn, RecordIn, RecordOut, ResumeIn, ResumeOut
from base import outbound

from . import forwarding, graph_deliveries

#: How many one pass of the worker takes per business.
RESUME_BATCH = 50

REFUSED_CODE = "email_inbox.refused"
NO_ANSWER_CODE = "email_inbox.no_answer"
PASSWORD_REJECTED_CODE = "email_inbox.password_rejected"
FORWARDED_FILE_GONE_CODE = "email_inbox.forwarded_file_gone"
#: Why an email did not leave, by what was answered when it is not tried again.
_NOT_SENT = {transmit.NO_ANSWER: NO_ANSWER_CODE, transmit.GONE: FORWARDED_FILE_GONE_CODE}


def deliver(scope: Scope, message_id: UUID) -> None:
    """Hand the email ``message_id`` to its servers if it is due and nobody else is on it."""
    system = system_context(scope)
    claimed = get("email_inbox.message.claim_delivery")(system, DeliveryRefIn(id=message_id))
    if claimed.claimed:
        carry(system, message_id, claimed.step)


def carry(ctx: OperationContext, message_id: UUID, step: str, *, retry: bool = True) -> RecordOut:
    """Hand over what ``step`` says of an email already claimed, with no connection held while the server answers, and
    record its answer; once sent, its copy in the sent folder right after."""
    handed = _handing(ctx, message_id, step)
    outbound.release()  # the server is waited for with no connection held
    outcome = handed()
    record = RecordIn(id=message_id, step=step, kind=outcome.kind, said=outcome.said, retry=retry)
    recorded = get("email_inbox.message.record_delivery")(ctx, record)
    if recorded.copy_due:
        return carry(ctx, message_id, COPY, retry=retry)
    return recorded


def _files(message: Message) -> tuple[composing.File, ...]:
    return tuple(
        composing.File(file.name, file.content_type, bytes(file.content)) for file in message.outgoing_files.all()
    )


def _outgoing(message: Message) -> composing.Outgoing:
    return composing.Outgoing(
        account=message.account.address,
        sender_name=message.from_name,
        to=tuple((entry["name"], entry["address"]) for entry in message.to),
        cc=tuple((entry["name"], entry["address"]) for entry in message.cc),
        bcc=tuple((entry["name"], entry["address"]) for entry in message.bcc),
        message_id=message.message_id,
        date=message.sent_at,
        subject=message.subject,
        text=message.text,
        quoted=message.quoted,
        in_reply_to=message.in_reply_to,
        references=tuple(message.references.split()),
        files=_files(message),
    )


def _handing(ctx: OperationContext, message_id: UUID, step: str) -> Callable[[], transmit.Outcome]:
    """What to ask the server for ``step``, read now (after the claim's COMMIT) and asked once the connections are
    given back: first the files of a forwarded email from its mailbox, then the email with them. The copy kept in the
    sent folder says its Bcc, as a mail program keeps it; one whose forwarded file is gone keeps none."""
    message = Message.objects.select_related("account", "conversation").get(pk=message_id)
    account = message.account
    if account.transport == Account.Transport.GRAPH and step != SEND:
        return partial(transmit.Outcome, transmit.NOWHERE)  # a Microsoft account's sent copy is Microsoft's
    bring = partial(forwarding.handing, forwarding.bringing(ctx.scope, message), _outgoing(message))
    if account.transport == Account.Transport.GRAPH:
        return partial(bring, graph_deliveries.sending(ctx.scope, account), gone_kind=transmit.GONE)
    try:
        password = mailserver.password_of(account)
    except CredentialsUnavailable as unavailable:
        return partial(transmit.Outcome, transmit.NO_ANSWER, unavailable.message)
    if step == SEND:
        return partial(bring, partial(_by_smtp, mailserver.outgoing(account), password), gone_kind=transmit.GONE)
    sent = Folder.objects.filter(account=account, role=Folder.Role.SENT).values_list("name", flat=True).first()
    keep = partial(_kept_copy, mailserver.incoming(account), password, sent or transmit.SENT_FOLDER)
    return partial(bring, keep, gone_kind=transmit.NOWHERE)


def _by_smtp(endpoint: mailserver.Endpoint, password: str, outgoing: composing.Outgoing) -> transmit.Outcome:
    return transmit.send(endpoint, password, composing.compose(outgoing))


def _kept_copy(endpoint: mailserver.Endpoint, password: str, folder: str, outgoing: composing.Outgoing) -> transmit.Outcome:
    return transmit.keep(endpoint, password, composing.raw(outgoing), folder)


# Not an assistant tool: the deliveries run it, as the system.
@operation(
    "email_inbox.message.claim_delivery",
    kind="command",
    permission=RECEIVE,
    input=DeliveryRefIn,
    output=ClaimOut,
    ai=INTERNAL,
)
def claim_delivery(ctx: OperationContext, data: DeliveryRefIn) -> dict:
    now = timezone.now()
    message = due(now).select_for_update(of=("self",), skip_locked=True).filter(pk=data.id).first()
    if message is None:
        return {"claimed": False}
    step = step_of(message)
    if step is None:
        # Nothing of it is handed over here (a chat's message the code of before left): it stops waiting.
        message.next_attempt_at = None
        message.save(update_fields=["next_attempt_at"])
        return {"claimed": False}
    message.claimed_until = now + LEASE
    message.attempts += 1
    if step == SEND:
        message.status = Message.Status.SENDING
    message.save(update_fields=["claimed_until", "attempts", "status"])
    return {"claimed": True, "step": step}


def _tell(ctx: OperationContext, name: str, message: Message) -> None:
    payload = {"id": str(message.id), "conversation_id": str(message.conversation_id), "account_id": str(message.account_id)}
    record_event(ctx, name, payload)


def _stop_account(ctx: OperationContext, account: Account, said: str) -> None:
    """The account's server refused its password: nothing more is read nor sent until it is corrected (F03)."""
    account.status = Account.Status.PASSWORD_REJECTED
    account.status_message = said
    account.sync_due_at = None
    account.save(update_fields=["status", "status_message", "sync_due_at", "updated_at"])
    record_event(ctx, events.ACCOUNT_UPDATED, {"id": str(account.id)})


def _failed(ctx: OperationContext, message: Message, code: str, said: str) -> None:
    message.status = Message.Status.FAILED
    message.error_code, message.error_message = code, said
    message.next_attempt_at = None
    _tell(ctx, events.MESSAGE_FAILED, message)


def _try_later(message: Message, said: str) -> None:
    message.error_code, message.error_message = NO_ANSWER_CODE, said
    message.next_attempt_at = timezone.now() + retry_after(message.attempts)


def _sent(ctx: OperationContext, message: Message, data: RecordIn) -> bool:
    """Record what the server answered to the email itself; whether its copy is due now."""
    if data.kind == transmit.DONE:
        message.status = Message.Status.SENT
        message.error_code = message.error_message = ""
        message.attempts = 0
        copy_due = not keeps_its_sent(message.account)
        message.next_attempt_at = timezone.now() if copy_due else None
        _tell(ctx, events.MESSAGE_DELIVERED, message)
        return copy_due
    if data.kind == transmit.PASSWORD_REJECTED:
        _stop_account(ctx, message.account, data.said)
        _failed(ctx, message, PASSWORD_REJECTED_CODE, data.said)
    elif data.kind == transmit.NO_ANSWER and data.retry:
        _try_later(message, data.said)
    else:
        _failed(ctx, message, _NOT_SENT.get(data.kind, REFUSED_CODE), data.said)
    return False


def _answered(ctx: OperationContext, message: Message) -> str | None:
    """The status of an email its server took or refused, once the scheduled draft it was, if any, knows: none when it
    never left and is that draft again. The drafts' side is reached by its operation's name: its module imports this
    one."""
    if message.status not in (Message.Status.SENT, Message.Status.FAILED):
        return message.status
    back = get("email_inbox.draft.record_delivery")(ctx, DeliveryRefIn(id=message.pk)).back
    return None if back else message.status


def _kept(ctx: OperationContext, message: Message, data: RecordIn) -> None:
    """Record what the mailbox answered to the copy: kept (or with nowhere to keep it), or to try again."""
    if data.kind in (transmit.DONE, transmit.NOWHERE):
        message.next_attempt_at = None
        message.in_sent_folder = message.in_sent_folder or data.kind == transmit.DONE
    elif data.kind == transmit.PASSWORD_REJECTED:
        _stop_account(ctx, message.account, data.said)
        message.next_attempt_at = timezone.now()  # due as soon as the password is corrected
    else:
        message.next_attempt_at = timezone.now() + retry_after(message.attempts)


# Not an assistant tool: the deliveries run it, as the system.
@operation(
    "email_inbox.message.record_delivery",
    kind="command",
    permission=RECEIVE,
    input=RecordIn,
    output=RecordOut,
    ai=INTERNAL,
)
def record_delivery(ctx: OperationContext, data: RecordIn) -> dict:
    message = Message.objects.select_for_update(of=("self",)).select_related("account").filter(pk=data.id).first()
    if message is None:
        return {"status": None}
    if data.step == SEND and message.status not in ON_ITS_WAY:
        return {"status": message.status}
    copy_due = False
    if data.step == SEND:
        copy_due = _sent(ctx, message, data)
    else:
        _kept(ctx, message, data)
    # The copy follows in the same delivery, which keeps its lease for it.
    message.claimed_until = message.claimed_until if copy_due else None
    message.save(
        update_fields=[
            "status",
            "error_code",
            "error_message",
            "attempts",
            "next_attempt_at",
            "claimed_until",
            "in_sent_folder",
        ]
    )
    status = _answered(ctx, message) if data.step == SEND else message.status
    return {"status": status, "copy_due": copy_due}


# Not an assistant tool: the worker's scheduled task.
@operation(
    "email_inbox.delivery.resume",
    kind="command",
    permission=RECEIVE,
    input=ResumeIn,
    output=ResumeOut,
    ai=INTERNAL,
)
def resume_deliveries(ctx: OperationContext, data: ResumeIn) -> dict:
    """Hand over again, as this business, the emails whose next try came and nobody is on."""
    rows = due(timezone.now()).select_for_update(of=("self",), skip_locked=True).order_by("next_attempt_at", "id")
    found = list(rows.values_list("id", flat=True)[:RESUME_BATCH])
    for message_id in found:
        outbound.after_commit(deliver, ctx.scope, message_id)
    return {"emails": len(found)}
