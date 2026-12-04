"""Walking a mailbox's folders over IMAP, without changing anything in it.

Only the inbox and the sent folder are read (the latter by its special use, ``\\Sent``, or the usual names when the
server does not mark it); the junk folder and the others never. Each folder is opened read-only (``EXAMINE``) and its
emails are fetched with ``BODY.PEEK``, so nothing is marked read; nothing here stores, copies, moves nor expunges.
"""

import datetime as dt
from collections.abc import Iterator
from dataclasses import dataclass

from imapclient.imapclient import SENT

INBOX = "INBOX"
#: Emails per fetch: what one batch the inbox keeps holds.
FETCH_BATCH = 25


@dataclass(frozen=True)
class Opened:
    name: str
    uidvalidity: int
    #: The highest UID the folder has given so far: where a full reading leaves it.
    top_uid: int


def to_read(client) -> list[tuple[str, str]]:
    """The folders to read, ``(role, name on the server)``: the inbox, and the sent folder when the server has one."""
    sent = client.find_special_folder(SENT)
    return [("inbox", INBOX), *([("sent", sent)] if sent else [])]


def open_folder(client, name: str) -> Opened:
    """Open ``name`` read-only: its UIDVALIDITY and its highest UID so far."""
    status = client.select_folder(name, readonly=True)
    uidnext = status.get(b"UIDNEXT")
    top = uidnext - 1 if uidnext else max(client.search(["ALL"]), default=0)
    return Opened(name=name, uidvalidity=status[b"UIDVALIDITY"], top_uid=top)


def new_uids(client, last_uid: int) -> list[int]:
    """The UIDs after ``last_uid``, in order (``n:*`` always names the highest one, even below ``n``)."""
    return sorted(uid for uid in client.search(["UID", f"{last_uid + 1}:*"]) if uid > last_uid)


def uids_since(client, day: dt.date) -> list[int]:
    """The UIDs of the emails the mailbox received on ``day`` or after, in order."""
    return sorted(client.search(["SINCE", day]))


def still_there(client, held: set[int]) -> set[int]:
    """Which of the UIDs ``held`` the folder still has."""
    if not held:
        return set()
    return held & set(client.search(["UID", f"{min(held)}:{max(held)}"]))


def fetched(client, uids: list[int], *, batch: int = FETCH_BATCH) -> Iterator[list[tuple[int, bytes, dt.datetime]]]:
    """The emails ``uids`` in batches of ``batch``: each one's UID, its bytes and when the mailbox received it. One
    gone between the search and the fetch is left out."""
    for start in range(0, len(uids), batch):
        chunk = uids[start : start + batch]
        answer = client.fetch(chunk, ["BODY.PEEK[]", "INTERNALDATE"])
        yield [
            (uid, answer[uid].get(b"BODY[]") or b"", _aware(answer[uid].get(b"INTERNALDATE")))
            for uid in chunk
            if uid in answer
        ]


def fetch_whole(client, uid: int) -> bytes | None:
    """The bytes of the email ``uid`` of the open folder; ``None`` when it is no longer there."""
    answer = client.fetch([uid], ["BODY.PEEK[]"])
    return answer[uid].get(b"BODY[]") if uid in answer else None


def _aware(moment: dt.datetime | None) -> dt.datetime | None:
    if moment is None or moment.tzinfo is not None:
        return moment
    return moment.replace(tzinfo=dt.UTC)
