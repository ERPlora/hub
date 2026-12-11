"""Reading a Microsoft mailbox through Graph (EMAIL_INBOX-F05, F23), for ``services.reading``: after the task's COMMIT,
with no transaction open while Microsoft answers, and kept as the reading over IMAP keeps it.

The inbox and Sent Items are each read by their changes from the link their last reading ended with: what came is
fetched whole, in MIME, and kept batch by batch (``email_inbox.message.store``), what left leaves the inbox
(``email_inbox.message.remove_gone``), and the link the changes end with is kept last. A folder never read brings what
it received in the last 30 days, the very first time closed and telling nobody; one whose link Microsoft no longer has
is read so again, matched by Message-ID, so nothing is repeated. An email the Hub already keeps is not fetched again.
Nothing changes in the mailbox.
"""

import datetime as dt
from dataclasses import asdict, dataclass

from live.context import OperationContext
from live.operations import get

from apps.email_inbox import folders, graph, parsing
from apps.email_inbox.models import Account, Folder
from apps.email_inbox.queries.sync import remote_ids_held
from apps.email_inbox.schemas.storing import RemoveGoneIn, StoreIn
from base import outbound

from .grants import mailbox_of

#: The folders read, ``(role, Graph's name)``: the inbox and Sent Items; never the junk folder nor the others.
FOLDERS = (("inbox", "inbox"), ("sent", "sentitems"))


def read_mailbox(system: OperationContext, account: Account, since: dt.datetime) -> None:
    """Read the Microsoft account ``account``; a folder never read, or forgotten, since ``since``."""
    held = {folder.role: folder for folder in account.folders.all()}
    outbound.release()  # Microsoft is waited for with no connection held
    with mailbox_of(system.scope, account, patient=True) as mailbox:
        for role, name in FOLDERS:
            _Folder(system, account, mailbox, role, name).read(held.get(role), since)


@dataclass(frozen=True)
class _Folder:
    """The reading of one folder: who keeps what it brings, the account, its mailbox and the folder."""

    system: OperationContext
    account: Account
    mailbox: graph.Mailbox
    role: str
    name: str

    def read(self, held: Folder | None, since: dt.datetime) -> None:
        try:
            self._walk(held.delta_link if held is not None else "", since, history=held is None)
        except graph.SyncGone:
            self._walk("", since, history=False)

    def _walk(self, link: str, since: dt.datetime, *, history: bool) -> None:
        known = remote_ids_held(self.account.id, self.role)
        outbound.release()
        for page in self.mailbox.changes(self.name, link, since):
            self._remove(page.removed)
            new = [(item_id, received) for item_id, received in page.added if item_id not in known]
            for start in range(0, len(new), folders.FETCH_BATCH):
                self._store(new[start : start + folders.FETCH_BATCH], history=history)
            known.update(item_id for item_id, _received in new)
            if page.delta_link:
                self._store([], history=history, delta_link=page.delta_link)

    def _remove(self, removed: list[str]) -> None:
        if not removed:
            return
        gone = RemoveGoneIn(account_id=self.account.id, folder=self.role, remote_ids=removed)
        get("email_inbox.message.remove_gone")(self.system, gone)
        outbound.release()

    def _store(self, batch: list[tuple[str, dt.datetime]], *, history: bool, delta_link: str | None = None) -> None:
        emails = []
        for item_id, received in batch:
            raw = self.mailbox.mime(item_id)
            if raw is not None:  # gone between its change and its fetch
                emails.append({"remote_id": item_id, **asdict(parsing.parse(raw, received_at=received))})
        kept = {"account_id": self.account.id, "folder": self.role, "name": self.name, "history": history}
        get("email_inbox.message.store")(
            self.system, StoreIn.model_validate({**kept, "delta_link": delta_link, "emails": emails})
        )
        outbound.release()
