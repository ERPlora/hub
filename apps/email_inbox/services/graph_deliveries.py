"""Sending an email from a Microsoft account through Graph (EMAIL_INBOX-F12, F13, F23), for ``services.deliveries``:
the email composed as for any account, in MIME, handed over after the claim's COMMIT with no connection held. While
its request fits one (``graph.fits_one_request``) it leaves in one ``sendMail``; larger, as a draft without its files,
the files uploaded to it and the draft sent. Microsoft keeps it in Sent Items both ways. Graph is not asked again at
once: an email whose sending got no answer is tried again as any other, with its same Message-ID."""

from collections.abc import Callable
from dataclasses import replace
from functools import partial

from live.context import Scope

from apps.email_inbox import composing, graph, transmit
from apps.email_inbox.credentials import CredentialsUnavailable
from apps.email_inbox.models import Account

from .grants import mailbox_of


def sending(scope: Scope, account: Account, outgoing: composing.Outgoing) -> Callable[[], transmit.Outcome]:
    """What sending ``outgoing`` from the Microsoft account ``account`` asks Graph, asked once called."""
    try:
        mailbox = mailbox_of(scope, account)
    except CredentialsUnavailable as unavailable:
        return partial(transmit.Outcome, transmit.NO_ANSWER, unavailable.message)
    raw = composing.compose(outgoing).message().as_bytes()
    if graph.fits_one_request(raw) or not outgoing.files:
        return partial(transmit.carried, partial(_send_mime, mailbox, raw))
    bare = composing.compose(replace(outgoing, files=())).message().as_bytes()
    return partial(transmit.carried, partial(_send_draft, mailbox, bare, outgoing))


def _send_mime(mailbox: graph.Mailbox, raw: bytes) -> None:
    with mailbox:
        mailbox.send_mime(raw)


def _send_draft(mailbox: graph.Mailbox, bare: bytes, outgoing: composing.Outgoing) -> None:
    with mailbox:
        mailbox.send_draft(bare, outgoing.files, message_id=outgoing.message_id)
