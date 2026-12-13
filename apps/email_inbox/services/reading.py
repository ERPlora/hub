"""Reading one account's mailbox after the task's COMMIT (EMAIL_INBOX-F05, F14), with no transaction open while the
server answers: what it brings is kept batch by batch, each in a short transaction of its own
(``email_inbox.message.store``), and how it went is recorded at the end (``email_inbox.account.record_sync``). A
Microsoft account is read through Graph (``graph_reading``), and its refusals end the same way.

Each folder (``folders``) is read from where it was left: the UIDs after the last one read. A folder never read, or
whose UIDVALIDITY changed, is read again for its last 30 days, matched by Message-ID so nothing is repeated; the very
first reading keeps them closed and tells nobody. What a folder no longer has leaves the inbox. The mailbox never
changes: nothing is marked read, moved nor deleted there.
"""

import datetime as dt
from dataclasses import asdict, dataclass
from uuid import UUID

from django.utils import timezone
from live.context import OperationContext, Scope, system_context
from live.operations import get

from apps.email_inbox import folders, mailserver, microsoft, parsing
from apps.email_inbox.models import Account, Folder
from apps.email_inbox.queries.sync import account_to_read, uids_held
from apps.email_inbox.schemas.storing import RemoveGoneIn, StoreIn
from apps.email_inbox.schemas.sync import RecordSyncIn
from base import outbound

from .graph_reading import read_mailbox

#: How far back a full reading of a folder goes.
HISTORY = dt.timedelta(days=30)


def read(scope: Scope, account_id: UUID) -> None:
    """Read the account ``account_id`` of ``scope`` and record how it went; nothing once it was disconnected."""
    account = account_to_read(account_id)
    if account is None:
        return
    system = system_context(scope)
    outcome, said = "read", ""
    try:
        _read_mailbox(system, account)
    except microsoft.ApplicationRefused:
        outcome = "application_refused"  # the platform's fault, logged where it happened: the account stays as it was
    except mailserver.PasswordRejected as failure:
        outcome, said = "password_rejected", failure.message
    except mailserver.MailServerError as failure:
        outcome, said = "unreachable", failure.message
    get("email_inbox.account.record_sync")(
        system, RecordSyncIn(account_id=account_id, outcome=outcome, message=said[:500])
    )


def _read_mailbox(system, account: Account) -> None:
    if account.transport == Account.Transport.GRAPH:
        read_mailbox(system, account, timezone.now() - HISTORY)
        return
    password = mailserver.password_of(account)
    held = {folder.role: folder for folder in account.folders.all()}
    outbound.release()  # the server is waited for with no connection held
    with mailserver.imap(mailserver.incoming(account), password) as client:
        session = _Session(system, account, client)
        for role, name in folders.to_read(client):
            session.read_folder(role, name, held.get(role))


@dataclass(frozen=True)
class _Session:
    """One reading of an account: who keeps what it brings, the account and its IMAP session."""

    system: OperationContext
    account: Account
    client: object

    def read_folder(self, role: str, name: str, held: Folder | None) -> None:
        opened = folders.open_folder(self.client, name)
        full = held is None or held.uidvalidity != opened.uidvalidity
        if full:
            uids = folders.uids_since(self.client, (timezone.now() - HISTORY).date())
        else:
            self._remove_gone(role, opened)
            uids = folders.new_uids(self.client, held.last_uid)
        for batch in folders.fetched(self.client, uids):
            if batch:
                last_uid = None if full else batch[-1][0]
                self._store(role, opened, batch, history=held is None, last_uid=last_uid)
        if full:
            self._store(role, opened, [], history=False, last_uid=opened.top_uid)

    def _remove_gone(self, role: str, opened: folders.Opened) -> None:
        kept = uids_held(self.account.id, role, opened.uidvalidity)
        outbound.release()
        gone = kept - folders.still_there(self.client, kept)
        if gone:
            get("email_inbox.message.remove_gone")(
                self.system,
                RemoveGoneIn(account_id=self.account.id, folder=role, uidvalidity=opened.uidvalidity, uids=sorted(gone)),
            )
            outbound.release()

    def _store(self, role: str, opened: folders.Opened, batch, *, history: bool, last_uid: int | None) -> None:
        emails = [
            {"uid": uid, **asdict(parsing.parse(raw, received_at=received or timezone.now()))}
            for uid, raw, received in batch
        ]
        get("email_inbox.message.store")(
            self.system,
            StoreIn.model_validate(
                {
                    "account_id": self.account.id,
                    "folder": role,
                    "name": opened.name,
                    "uidvalidity": opened.uidvalidity,
                    "last_uid": last_uid,
                    "history": history,
                    "emails": emails,
                }
            ),
        )
        outbound.release()
