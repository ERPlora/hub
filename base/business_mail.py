"""The mail a business sends its customers: it leaves as ERPlora, and its replies go to the business.

The mail server sends only as ERPlora's mailbox, which discards what it receives, so every letter says where its replies
go: the email of the account of the business's owner, the one address of a business the Hub knows.

A business may also have connected addresses of its own, which an app keeps and sends through (the email inbox). That app
declares on its ``LiveAppConfig`` the addresses a person may send from (``mail_senders(ctx)``: ``(address, refusal)``
pairs, the refusal empty when the address sends, else ``PASSWORD_REJECTED`` or ``SIGNED_OUT``) and how a letter leaves from one of them (``mail_send(ctx, address,
letter)``, ``NotSent`` when it did not). Whoever sends a letter offers them as «Send from»; without any, it leaves as
ERPlora's.
"""

import logging
import smtplib
import uuid
from dataclasses import dataclass
from email.utils import parseaddr

from botocore.exceptions import BotoCoreError, ClientError
from django.conf import settings
from django.core.mail import EmailMessage
from live.context import OperationContext, Scope
from live.meta import all_live_app_configs

from base.apps_on import active_apps
from base.models import Membership
from base.permissions import access_for, is_a_person
from base.queries.people import people_of

logger = logging.getLogger(__name__)

#: The address takes no mail: sending it again changes nothing.
REFUSED = "refused"
#: The mail server could not take it now.
UNAVAILABLE = "unavailable"
#: The business's address it was to leave from no longer accepts its password.
PASSWORD_REJECTED = "password_rejected"
#: The business's address it was to leave from lost the permission its sign-in gave: it is signed in again.
SIGNED_OUT = "signed_out"
#: From this reply code on, a mail server refuses for good (RFC 5321, 4.2.1).
PERMANENT = 500


class NotSent(Exception):
    """The letter did not leave; ``code`` says why (``REFUSED``, ``UNAVAILABLE``, ``PASSWORD_REJECTED``, ``SIGNED_OUT``)."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


@dataclass(frozen=True)
class Letter:
    """One email to one customer: with where its replies go and one file, or, from the platform, with neither."""

    to: str
    subject: str
    body: str
    #: Names the letter: a mailbox that gets it twice shows it once.
    key: uuid.UUID
    reply_to: str = ""
    filename: str = ""
    content: bytes = b""
    content_type: str = ""


@dataclass(frozen=True)
class Sender:
    """An address of the business's own a person may send from, kept by the app ``app``; ``refusal`` says why nothing
    leaves from it now (``PASSWORD_REJECTED``, ``SIGNED_OUT``), empty when it sends."""

    address: str
    app: str
    refusal: str = ""


def senders(ctx: OperationContext) -> list[Sender]:
    """The addresses of its own the business lets the person behind ``ctx`` send from, as every app that is on and keeps
    some says; none for a caller who is no person."""
    if not is_a_person(ctx.actor):
        return []
    on = active_apps(ctx.scope)
    return [
        Sender(address, config.label, refusal)
        for config in all_live_app_configs()
        if config.label in on and hasattr(config, "mail_senders")
        for address, refusal in config.mail_senders(ctx)
    ]


def sender_of(ctx: OperationContext, address: str) -> Sender | None:
    """The address ``address`` of ``senders``, whatever its capitals; ``None`` when ``ctx`` may not send from it."""
    wanted = address.strip().lower()
    return next((sender for sender in senders(ctx) if sender.address.lower() == wanted), None)


def send_from(scope: Scope, address: str, letter: Letter, sent_by: str) -> None:
    """Hand ``letter`` to the app that keeps ``address``, to leave from there as the person ``sent_by`` (a username),
    with what that person may do now; ``NotSent`` when it did not leave. Whoever calls it has no transaction open."""
    user = next((person["user"] for person in people_of(scope.key) if _named(person["user"], sent_by)), None)
    ctx = OperationContext(scope=scope, actor=user, permissions=access_for(user, scope), language=settings.LANGUAGE_CODE)
    sender = sender_of(ctx, address) if user is not None else None
    if sender is None:
        raise NotSent(UNAVAILABLE)
    if sender.refusal:
        raise NotSent(sender.refusal)
    config = next(config for config in all_live_app_configs() if config.label == sender.app)
    config.mail_send(ctx, sender.address, letter)


def _named(user, username: str) -> bool:
    return user is not None and user.get_username() == username


def reply_address(scope: Scope) -> str:
    """Where the replies to ``scope``'s business go; empty when no owner of it has an email."""
    owners = (person for person in people_of(scope.key) if person["role"] == Membership.Role.OWNER)
    return next((person["email"] for person in owners if person["email"]), "")


def send(letter: Letter) -> None:
    """Hand ``letter`` to the mail server, or ``NotSent``: whoever calls it has no transaction open."""
    message = EmailMessage(
        subject=" ".join(letter.subject.split()),
        body=letter.body,
        to=[letter.to],
        reply_to=[letter.reply_to] if letter.reply_to else [],
        attachments=[(letter.filename, letter.content, letter.content_type)] if letter.filename else [],
        headers={"Message-ID": f"<{letter.key}@{_sender_domain()}>"},
    )
    try:
        taken = message.send()
    except (smtplib.SMTPException, OSError, BotoCoreError, ClientError) as failure:
        # Its text may carry the customer's address: only its kind is logged.
        logger.warning("business mail: %s did not leave (%s)", letter.key, type(failure).__name__)
        raise NotSent(_why(failure)) from failure
    if not taken:
        raise NotSent(UNAVAILABLE)


def _why(failure: Exception) -> str:
    if isinstance(failure, smtplib.SMTPRecipientsRefused):
        answers = [code for code, _text in failure.recipients.values()]
        if answers and min(answers) >= PERMANENT:
            return REFUSED
    return UNAVAILABLE


def _sender_domain() -> str:
    return parseaddr(settings.DEFAULT_FROM_EMAIL)[1].partition("@")[2]
