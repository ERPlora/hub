"""Forwarding an email (EMAIL_INBOX-F32): a new email of an account that carries an email of the inbox quoted below its
text, as a mail program forwards it, and the files of it the person keeps. The Hub never keeps those files: the email
names them (its file's ``forwarded``: the forwarded email and that file of it) and its delivery brings them from the
forwarded email's mailbox, as opening a file does, with nothing of the database held while the mailbox answers. A file
no longer there leaves the email «Not sent» with why; a mailbox that does not answer is asked again later, as any
server that does not answer."""

import base64
import uuid
from collections.abc import Callable
from dataclasses import dataclass, replace
from uuid import UUID

from django.utils import timezone, translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext, Scope
from live.errors import NotFound

from apps.email_inbox import composing, mailserver, parsing, transmit
from apps.email_inbox.credentials import CredentialsUnavailable
from apps.email_inbox.models import Account, Draft, Message
from apps.email_inbox.queries import access
from apps.email_inbox.queries.attachments import file_of, where_is
from apps.email_inbox.schemas.attachments import LocatedOut
from base.business import business_zone

from .attachments import whole_email

SOURCE_GONE = _("The email it forwards is no longer in the inbox.")
FILE_GONE = _("The file %(name)s of the forwarded email is no longer in the mailbox.")


class Gone(Exception):
    """A file the email carries is no longer where it was."""

    def __init__(self, name: str):
        super().__init__(name)
        self.reason = str(FILE_GONE % {"name": name})


# ── The draft ──────────────────────────────────────────────────────────────────────────────────────────────────────


def start(ctx: OperationContext, draft: Draft, message_id: UUID) -> None:
    """``draft`` forwards the email ``message_id``, which ``ctx`` reaches, with all its files (not the pictures inside
    its formatted text)."""
    source = access.message(ctx, message_id)
    draft.forward, draft.forward_of = True, source
    draft.forward_files = [file["id"] for file in source.attachments if not parsing.is_inline(file, source.html)]


def still_forwarded(draft: Draft, kept: list[UUID]) -> list[str]:
    """The forwarded email's files of ``draft`` that ``kept`` keeps."""
    wanted = {str(file_id) for file_id in kept}
    return [file_id for file_id in draft.forward_files if file_id in wanted]


def weight(draft: Draft, forwarded: list[str]) -> int:
    """What the forwarded email's files ``forwarded`` weigh."""
    if draft.forward_of is None:
        return 0
    return sum(file.get("size", 0) for file in draft.forward_of.attachments if file.get("id") in forwarded)


def gone(draft: Draft) -> str:
    """Why ``draft`` cannot leave because of what it forwards: the forwarded email left the inbox; else empty."""
    return str(SOURCE_GONE) if draft.forward and draft.forward_of_id is None else ""


def accounts_needed(draft: Draft) -> list[Account]:
    """The accounts whoever sends ``draft`` reaches: its own, and the forwarded email's."""
    return [draft.account, *([draft.forward_of.account] if draft.forward_of is not None else [])]


def _addresses(entries: list[dict]) -> tuple[composing.Address, ...]:
    return tuple((entry.get("name", ""), entry.get("address", "")) for entry in entries)


def mail(ctx: OperationContext, draft: Draft) -> dict:
    """What a forward says beyond its text when it leaves: the email it forwards quoted, in ``ctx``'s language and at
    the business's clock, and its files (``Message.attachments``) named where they are; nothing for another email."""
    source = draft.forward_of
    if source is None:
        return {}
    email = composing.Forwarded(
        sender=(source.from_name, source.from_address),
        when=timezone.localtime(source.sent_at, business_zone()),
        subject=source.subject,
        to=_addresses(source.to),
        cc=_addresses(source.cc),
        text="\n\n".join(part for part in (source.text, source.quoted) if part),
    )
    with translation.override(ctx.language):
        quoted = composing.forwarded(email)
    files = [_named(source, file_id) for file_id in draft.forward_files]
    return {"quoted": quoted, "attachments": [file for file in files if file is not None]}


def _named(source: Message, file_id: str) -> dict | None:
    file = file_of(source, file_id)
    if file is None:
        return None
    return {
        "id": str(uuid.uuid7()),
        "name": file.get("name", ""),
        "content_type": file.get("content_type", ""),
        "size": file.get("size", 0),
        "content_id": "",
        "part": "",
        "forwarded": {"message_id": str(source.pk), "id": file_id},
    }


# ── The delivery ───────────────────────────────────────────────────────────────────────────────────────────────────


@dataclass(frozen=True)
class _ToBring:
    """A forwarded file: its content, while the Hub keeps a copy of it, or where its email is in the mailbox."""

    name: str
    content_type: str
    content: bytes | None = None
    account: Account | None = None
    located: LocatedOut | None = None


def bringing(scope: Scope, message: Message) -> Callable[[], tuple[composing.File, ...]]:
    """What bringing the forwarded files of ``message`` asks, read now and asked once called, with no connection
    held: their content, or ``Gone``."""
    wanted = [_where(file) for file in message.attachments if file.get("forwarded") and not file.get("part")]
    return lambda: _brought(scope, wanted)


def _where(file: dict) -> _ToBring:
    origin = file["forwarded"]
    source = Message.objects.select_related("account").filter(pk=origin["message_id"]).first()
    original = file_of(source, origin["id"]) if source is not None else None
    name, content_type = file.get("name", ""), file.get("content_type", "")
    if original is None:
        return _ToBring(name, content_type)
    try:
        found = LocatedOut.model_validate(where_is(source, original))
    except NotFound:
        return _ToBring(name, content_type)
    if found.content_base64 is not None:
        return _ToBring(name, content_type, content=base64.b64decode(found.content_base64))
    return _ToBring(name, content_type, account=source.account, located=found)


def _brought(scope: Scope, wanted: list[_ToBring]) -> tuple[composing.File, ...]:
    emails: dict[tuple, bytes | None] = {}
    files = []
    for one in wanted:
        content = one.content if one.content is not None else _from_the_mailbox(scope, one, emails)
        files.append(composing.File(one.name, one.content_type, content))
    return tuple(files)


def _from_the_mailbox(scope: Scope, one: _ToBring, emails: dict) -> bytes:
    """The file's content from its email in the mailbox, each email brought once."""
    if one.located is None:
        raise Gone(one.name)
    key = (one.account.pk, one.located.remote_id, one.located.folder, one.located.uidvalidity, one.located.uid)
    if key not in emails:
        try:
            emails[key] = whole_email(scope, one.located, one.account, apart=False)
        except mailserver.Refused:
            emails[key] = None
    found = parsing.attachment_content(emails[key], one.located.part) if emails[key] is not None else None
    if found is None:
        raise Gone(one.name)
    return found[2]


def handing(
    bring: Callable[[], tuple[composing.File, ...]],
    outgoing: composing.Outgoing,
    hand: Callable[[composing.Outgoing], transmit.Outcome],
    *,
    gone_kind: str,
) -> transmit.Outcome:
    """Bring the forwarded files, then hand ``outgoing`` with them over. A file no longer there answers ``gone_kind``; a
    forwarded email's mailbox that does not answer, or does not let in, is asked again later: it never stops the
    account the email leaves from."""
    try:
        files = bring()
    except Gone as missing:
        return transmit.Outcome(gone_kind, missing.reason[:500])
    except (mailserver.MailServerError, CredentialsUnavailable) as failure:
        return transmit.Outcome(transmit.NO_ANSWER, failure.message[:500])
    return hand(replace(outgoing, files=(*outgoing.files, *files)))
