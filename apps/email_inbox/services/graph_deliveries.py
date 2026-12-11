"""Sending an email from a Microsoft account through Graph (EMAIL_INBOX-F12, F13, F23), for ``services.deliveries``:
the email composed as for any account, in MIME, handed over after the claim's COMMIT with no connection held. Up to
``graph.ONE_REQUEST_MAX`` it leaves in one ``sendMail``; larger, as a draft without its files, the files uploaded to it
and the draft sent. Microsoft keeps it in Sent Items both ways."""

from collections.abc import Callable, Sequence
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
    if len(raw) <= graph.ONE_REQUEST_MAX or not outgoing.files:
        return partial(transmit.carried, partial(_send, mailbox, raw, ()))
    bare = composing.compose(replace(outgoing, files=())).message().as_bytes()
    return partial(transmit.carried, partial(_send, mailbox, bare, outgoing.files))


def _send(mailbox: graph.Mailbox, raw: bytes, files: Sequence[composing.File]) -> None:
    with mailbox:
        if files:
            mailbox.send_draft(raw, files)
        else:
            mailbox.send_mime(raw)
