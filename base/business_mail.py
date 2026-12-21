"""The mail of a business: from ERPlora's address only to the business's own people, with its replies to the business.

The mail server sends only as ERPlora's mailbox, which discards what it receives, so every letter says where its replies
go: the email of the account of the business's owner, the one address of a business the Hub knows. A letter from that
address goes only to one of the business's people (``recipients``), who forwards it: an address typed freely would let
anyone send as ERPlora to strangers. Only the platform's own notices (``send_notice``) go to an address nobody of the
business typed, the one a customer gave when writing first.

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
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext, Scope
from live.meta import all_live_app_configs

from base.apps_on import active_apps
from base.models import Membership
from base.permissions import access_for, is_a_person
from base.queries.people import people_of
from base.sensitive import VIEW_TEAM_CONTACT

logger = logging.getLogger(__name__)

#: The address takes no mail: sending it again changes nothing.
REFUSED = "refused"
#: The mail server could not take it now.
UNAVAILABLE = "unavailable"
#: The business's address it was to leave from no longer accepts its password.
PASSWORD_REJECTED = "password_rejected"
#: The business's address it was to leave from lost the permission its sign-in gave: it is signed in again.
SIGNED_OUT = "signed_out"
#: The address is none of the business's people's: from ERPlora's address nothing goes to it.
NOT_A_MEMBER = "not_a_member"
#: Why an address typed for a letter from ERPlora's address is refused, under its field.
NOT_ONE_OF_US = _("From ERPlora's address the email only goes to someone of the business, who forwards it.")
#: From this reply code on, a mail server refuses for good (RFC 5321, 4.2.1).
PERMANENT = 500


class NotSent(Exception):
    """The letter did not leave; ``code`` says why (``REFUSED``, ``UNAVAILABLE``, ``PASSWORD_REJECTED``, ``SIGNED_OUT``,
    ``NOT_A_MEMBER``)."""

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


@dataclass(frozen=True)
class Recipient:
    """One of the business's people a letter from ERPlora's address may go to."""

    name: str
    email: str


def recipients(ctx: OperationContext) -> list[Recipient]:
    """Whom the person behind ``ctx`` may send a letter to from ERPlora's address: themselves first and, when they see
    the team's contact details, the rest of the business's people with an email; nobody for a caller who is no person."""
    if not is_a_person(ctx.actor):
        return []
    username = ctx.actor.get_username()
    people = [person for person in people_of(ctx.scope.key) if person["email"]]
    own = [person for person in people if person["id"] == username]
    others = [person for person in people if person["id"] != username] if ctx.has(VIEW_TEAM_CONTACT) else []
    return [Recipient(person["name"], person["email"]) for person in own + others]


def is_member(scope: Scope, address: str) -> bool:
    """Whether ``address`` is the email of one of the people of ``scope``'s business, whatever its capitals."""
    wanted = address.strip().lower()
    return bool(wanted) and any(person["email"].lower() == wanted for person in people_of(scope.key))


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


def sender_addresses(ctx: OperationContext) -> list[str]:
    """The addresses of ``senders``, as a window offers them under «Send from»."""
    return [sender.address for sender in senders(ctx)]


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


def reply_to(scope: Scope, sender: str) -> str | None:
    """Where the replies to a letter go: from ``sender``, an address of the business's own, they reach it and nothing is
    added; from ERPlora's, to the owner (``reply_address``), and ``None`` when no owner has an email."""
    if sender:
        return ""
    return reply_address(scope) or None


def deliver(scope: Scope, letter: Letter, sender: str = "", sent_by: str = "") -> None:
    """Hand ``letter`` over from ``sender`` as the person ``sent_by`` (``send_from``) or, without it, from ERPlora's
    address (``send``); ``NotSent`` when it did not leave. Whoever calls it has no transaction open."""
    if sender:
        send_from(scope, sender, letter, sent_by)
    else:
        send(scope, letter)


def send(scope: Scope, letter: Letter) -> None:
    """Hand ``letter`` to the mail server once it goes to one of the people of ``scope``'s business, or ``NotSent``:
    whoever calls it has no transaction open."""
    if not is_member(scope, letter.to):
        raise NotSent(NOT_A_MEMBER)
    _hand_over(letter)


def send_notice(letter: Letter) -> None:
    """Hand the platform's own ``letter`` to the mail server, to the address it carries, or ``NotSent``: only for an
    address nobody of the business typed, the one a customer gave when writing to the business first (the chat)."""
    _hand_over(letter)


def _hand_over(letter: Letter) -> None:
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
