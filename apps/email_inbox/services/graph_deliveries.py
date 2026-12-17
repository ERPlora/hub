"""Sending an email from a Microsoft account through Graph (EMAIL_INBOX-F12, F13, F23), for ``services.deliveries``:
the email composed as for any account, in MIME, handed over after the claim's COMMIT with no connection held. While
its request fits one (``graph.fits_one_request``) it leaves in one ``sendMail``; larger, or with a Bcc, as a draft
without its files, its ``bccRecipients`` set, the files uploaded to it and the draft sent. Microsoft keeps it in Sent
Items both ways. Graph is not asked again at
once: an email whose sending got no answer is tried again as any other, with its same Message-ID."""

from collections.abc import Callable
from dataclasses import replace
from functools import partial

from live.context import Scope

from apps.email_inbox import composing, graph, transmit
from apps.email_inbox.credentials import CredentialsUnavailable
from apps.email_inbox.models import Account

from .grants import mailbox_of


def sending(scope: Scope, account: Account) -> Callable[[composing.Outgoing], transmit.Outcome]:
    """What sending an email from the Microsoft account ``account`` asks Graph, its mailbox opened now and the email
    composed once called."""
    try:
        mailbox = mailbox_of(scope, account)
    except CredentialsUnavailable as unavailable:
        why = transmit.Outcome(transmit.NO_ANSWER, unavailable.message)
        return lambda outgoing: why
    return partial(_hand, mailbox)


def _hand(mailbox: graph.Mailbox, outgoing: composing.Outgoing) -> transmit.Outcome:
    raw = _mime(outgoing)
    if not outgoing.bcc and (graph.fits_one_request(raw) or not outgoing.files):
        return transmit.carried(partial(_send_mime, mailbox, raw))
    return transmit.carried(partial(_send_draft, mailbox, _mime(replace(outgoing, files=())), outgoing))


def _mime(outgoing: composing.Outgoing) -> bytes:
    """The email in MIME as Graph takes it, never with its Bcc: that goes in the draft's ``bccRecipients``."""
    return composing.compose(outgoing).message().as_bytes()


def _send_mime(mailbox: graph.Mailbox, raw: bytes) -> None:
    with mailbox:
        mailbox.send_mime(raw)


def _send_draft(mailbox: graph.Mailbox, bare: bytes, outgoing: composing.Outgoing) -> None:
    with mailbox:
        mailbox.send_draft(bare, outgoing.files, message_id=outgoing.message_id, bcc=outgoing.bcc)
