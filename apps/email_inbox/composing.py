"""The emails the Hub writes, as a mail program leaves them (WORKBOOK «Lo que se envía»).

A reply goes from the account's address with the name of whoever answers, to the Reply-To of the email it answers (else
its From), in its thread (In-Reply-To and References), with one «Re:» and the email it answers quoted below; nothing
marks it automatic. A forward carries the email it forwards below, with who wrote it, when and to whom. Bcc goes in the
envelope only: never in what the others get. Nothing here talks to a server or the database.
"""

import datetime as dt
import re
from dataclasses import dataclass
from email.utils import format_datetime, formataddr
from uuid import UUID

from django.core.mail import EmailMultiAlternatives
from django.utils import formats
from django.utils.html import escape, urlize
from django.utils.translation import gettext as _

#: A name and an address; the name may be empty.
Address = tuple[str, str]

#: Every «Re:» a subject starts with, «Re [2]:» and «RE:» included.
_REPLY_PREFIXES = re.compile(r"^(\s*re\s*(\[\d+\])?\s*:\s*)+", re.IGNORECASE)


@dataclass(frozen=True)
class File:
    """A file attached to an email."""

    name: str
    content_type: str
    content: bytes


@dataclass(frozen=True)
class Outgoing:
    """An email the Hub sends from an account."""

    account: str
    sender_name: str
    to: tuple[Address, ...]
    message_id: str
    date: dt.datetime
    cc: tuple[Address, ...] = ()
    subject: str = ""
    text: str = ""
    quoted: str = ""
    in_reply_to: str = ""
    references: tuple[str, ...] = ()
    files: tuple[File, ...] = ()
    bcc: tuple[Address, ...] = ()


@dataclass(frozen=True)
class Forwarded:
    """The email a forward carries below its text."""

    sender: Address
    when: dt.datetime
    subject: str
    to: tuple[Address, ...]
    cc: tuple[Address, ...]
    text: str


def domain_of(address: str) -> str:
    return address.rpartition("@")[2].lower()


def message_id_for(key: UUID, account: str) -> str:
    """The Message-ID (without its angle brackets) of what is sent with ``key`` from ``account``: the same on every
    attempt, so that a server that got it already does not repeat it."""
    return f"{key}@{domain_of(account)}"


def reply_subject(subject: str) -> str:
    rest = _REPLY_PREFIXES.sub("", subject).strip()
    return f"Re: {rest}" if rest else "Re:"


def answer_to(reply_to: list[dict], from_address: str, from_name: str) -> Address:
    """Who a reply to an email goes to: the address its Reply-To asks for, else whoever sent it."""
    for entry in reply_to:
        if entry.get("address"):
            return entry.get("name", ""), entry["address"]
    return from_name, from_address


def reply_all_cc(to: list[dict], cc: list[dict], *, leaving: set[str]) -> list[dict]:
    """Whom a reply to all copies: everyone else the email went to (its To, then its Cc), each once, without the
    addresses in ``leaving`` (lowercased: the account's own and whom the reply goes to)."""
    seen, copied = set(leaving), []
    for entry in [*to, *cc]:
        key = entry.get("address", "").strip().lower()
        if key and key not in seen:
            seen.add(key)
            copied.append({"address": entry["address"].strip(), "name": entry.get("name", "")})
    return copied


def thread_of(message_id: str, references: str) -> tuple[str, tuple[str, ...]]:
    """The In-Reply-To and the References of an answer to the email ``message_id`` whose References are
    ``references`` (RFC 5322, 3.6.4)."""
    if not message_id:
        return "", ()
    return message_id, (*references.split(), message_id)


def quotation(text: str, sender_name: str, sender_address: str, when: dt.datetime) -> str:
    """``text`` quoted as a mail program quotes the email it answers: who wrote it and when, then each line marked,
    in the active language and at ``when``'s clock."""
    sender = f"{sender_name} <{sender_address}>" if sender_name else sender_address
    said = _("On %(date)s, %(sender)s wrote:") % {
        "date": formats.date_format(when, "DATETIME_FORMAT"),
        "sender": sender,
    }
    lines = [f"> {line}" if line else ">" for line in text.splitlines()]
    return "\n".join([said, *lines])


def _named(address: Address) -> str:
    name, where = address
    return f"{name} <{where}>" if name else where


def forwarded(email: Forwarded) -> str:
    """``email`` as a mail program forwards it below the text: who wrote it, when (in the active language and at
    ``when``'s clock), its subject and to whom, then its text."""
    lines = [
        _("---------- Forwarded message ----------"),
        _("From: %(sender)s") % {"sender": _named(email.sender)},
        _("Date: %(date)s") % {"date": formats.date_format(email.when, "DATETIME_FORMAT")},
        (_("Subject: %(subject)s") % {"subject": email.subject}).rstrip(),
    ]
    if email.to:
        lines.append(_("To: %(to)s") % {"to": ", ".join(_named(one) for one in email.to)})
    if email.cc:
        lines.append(_("Cc: %(cc)s") % {"cc": ", ".join(_named(one) for one in email.cc)})
    return "\n".join([*lines, "", email.text])


def _plain(outgoing: Outgoing) -> str:
    return "\n\n".join(part for part in (outgoing.text, outgoing.quoted) if part) + "\n"


def _html_lines(text: str) -> str:
    return urlize(text, autoescape=True).replace("\n", "<br>")


def _html(outgoing: Outgoing) -> str:
    blocks = [f"<div>{_html_lines(outgoing.text)}</div>"] if outgoing.text else []
    if outgoing.quoted:
        blocks.append(f'<blockquote type="cite">{escape(outgoing.quoted).replace(chr(10), "<br>")}</blockquote>')
    return f"<html><body>{''.join(blocks)}</body></html>"


def _thread_headers(in_reply_to: str, references: tuple[str, ...]) -> dict[str, str]:
    if not in_reply_to:
        return {}
    return {"In-Reply-To": f"<{in_reply_to}>", "References": " ".join(f"<{one}>" for one in references)}


def compose(outgoing: Outgoing) -> EmailMultiAlternatives:
    """The email to hand to the account's server: its text with a formatted copy, and its files."""
    message = EmailMultiAlternatives(
        subject=" ".join(outgoing.subject.split()),
        body=_plain(outgoing),
        from_email=formataddr((outgoing.sender_name, outgoing.account)),
        to=[formataddr(address) for address in outgoing.to],
        cc=[formataddr(address) for address in outgoing.cc],
        bcc=[formataddr(address) for address in outgoing.bcc],
        headers={
            "Message-ID": f"<{outgoing.message_id}>",
            "Date": format_datetime(outgoing.date),
            **_thread_headers(outgoing.in_reply_to, outgoing.references),
        },
    )
    message.attach_alternative(_html(outgoing), "text/html")
    for file in outgoing.files:
        message.attach(file.name, file.content, file.content_type)
    return message


def raw(outgoing: Outgoing) -> bytes:
    """The email whole, in MIME, as its sender keeps it in their sent folder and as Microsoft Graph takes it to send:
    with its Bcc, which Graph sends to and takes off what the others get."""
    message = compose(outgoing).message()
    if outgoing.bcc:
        message["Bcc"] = ", ".join(formataddr(address) for address in outgoing.bcc)
    return message.as_bytes()
