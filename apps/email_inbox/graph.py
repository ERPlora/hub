"""A Microsoft mailbox through Microsoft Graph: what reading it, opening an email whole and sending from it ask Graph,
outside any transaction, with the access token ``microsoft`` gives for the account's grant.

The mailbox is the signed-in person's own (``me``) or a shared one they have access to (``users/<address>``). Every
request asks for immutable ids (``Prefer: IdType="ImmutableId"``): an email keeps its id when it moves. A folder is
read by its changes (``messages/delta``): the first time, what it received since a day; then, from the link the last
reading ended with, what came and what left. An email comes whole in MIME (``$value``) and leaves in MIME: in one
``sendMail`` while its request fits ``ONE_REQUEST_MAX``, larger as a draft whose files are uploaded (an upload session
for one too large for a request) and then sent. Microsoft keeps in Sent Items what leaves both ways. A draft that
could not be sent is taken out; one whose sending got no answer stays, and the next try of the same email finds it by
its Message-ID: taken out if it is still a draft, or nothing sent again if it left.

An access token Graph no longer takes is renewed once (``microsoft.token``), and a grant Microsoft renews goes to
``keep`` at once. What Graph refuses is ``mailserver``'s error, with Microsoft's words: a grant refused,
``PasswordRejected``; Graph busy or silent (408, 429, 5xx, no answer, an answer that cannot be read), ``Unreachable``;
the mailbox refused to whoever signed in, ``NoAccess``; anything else, ``Refused``; a link of a reading Microsoft no
longer has, ``SyncGone``. Only a ``patient`` mailbox, the
background reading's, waits for a short wait Graph asks for and asks again, and only what reads: a request that writes
may have been done, and what a person waits for does not wait.
"""

import base64
import datetime as dt
import json
import logging
import time
from collections.abc import Callable, Iterator, Sequence
from dataclasses import dataclass
from urllib.parse import quote

import httpx
from django.conf import settings
from django.utils.translation import gettext_lazy as _

from apps.email_inbox import composing, microsoft
from apps.email_inbox.mailserver import MailServerError, PasswordRejected, Refused, Unreachable

logger = logging.getLogger(__name__)

#: The largest body one request carries, in bytes: under the 3 MB Microsoft documents for one request, with room.
ONE_REQUEST_MAX = 3_000_000
#: Each part of a file uploaded in a session: a multiple of 320 KiB, as Microsoft asks, under ``ONE_REQUEST_MAX``.
UPLOAD_CHUNK = 9 * 320 * 1024
#: Emails a page of a folder's changes brings.
PAGE = 50
#: The longest wait Graph may ask for that the reading waits for before asking again, in seconds; and how many times.
WAIT_MOST = 30
TRIES = 3
UNREADABLE = _("Microsoft's answer could not be read.")
_BUSY = frozenset({429, 503, 504})
_IMMUTABLE = 'IdType="ImmutableId"'


class SyncGone(Refused):
    """Microsoft no longer has the link where the reading of a folder was left: it starts again."""


class NoAccess(Refused):
    """Graph refused the mailbox to whoever signed in: they have no access to it (a shared mailbox without full
    access), or there is none of that address. A mailbox without Microsoft's email is not this one: Microsoft says so."""


@dataclass(frozen=True)
class Page:
    """A page of a folder's changes: the emails new to it (or changed), with when the mailbox received each; those that
    left it; and, on the last page, the link the next reading starts from."""

    added: list[tuple[str, dt.datetime]]
    removed: list[str]
    delta_link: str = ""


def mailbox_path(address: str, signed_in_as: str) -> str:
    """Where Graph has the mailbox ``address`` for whoever signed in as ``signed_in_as``."""
    return "me" if address.casefold() == signed_in_as.casefold() else f"users/{quote(address, safe='@')}"


def fits_one_request(raw: bytes) -> bool:
    """Whether the email ``raw`` leaves in one request: what is sent is its base64."""
    return 4 * -(-len(raw) // 3) <= ONE_REQUEST_MAX


class Mailbox:
    """The mailbox ``address``, reached with the grant ``grant`` left by the sign-in of ``signed_in_as``; a grant
    Microsoft renews goes to ``keep``. ``patient``: the background reading's, which waits for a short wait Graph asks
    for. Used inside ``with``, which holds its connection to Graph."""

    def __init__(self, address: str, signed_in_as: str, grant: str, keep: Callable[[str], None], *, patient=False):
        self.path = mailbox_path(address, signed_in_as)
        self._grant, self._keep, self._patient = grant, keep, patient
        self._access = ""
        self._client: httpx.Client | None = None

    def __enter__(self) -> Mailbox:
        self._client = httpx.Client(base_url=settings.MICROSOFT_GRAPH_URL, timeout=microsoft.TIMEOUT)
        return self

    def __exit__(self, *exc) -> None:
        self._client.close()

    def probe(self) -> None:
        """Whether Graph lets this grant into the mailbox: its inbox answers."""
        self._call("GET", f"{self.path}/mailFolders/inbox", params={"$select": "id"})

    def changes(self, folder: str, link: str, since: dt.datetime) -> Iterator[Page]:
        """The changes of ``folder`` since ``link``; without one, what it received since ``since``."""
        url, params = link, None
        if not link:
            url = f"{self.path}/mailFolders/{folder}/messages/delta"
            moment = since.astimezone(dt.UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
            params = {"$select": "receivedDateTime", "$filter": f"receivedDateTime ge {moment}"}
        while url:
            body = _json(self._call("GET", url, params=params, prefer=f"odata.maxpagesize={PAGE}"))
            yield _page(body)
            url, params = body.get("@odata.nextLink", ""), None

    def mime(self, message_id: str) -> bytes | None:
        """The email ``message_id`` whole, in MIME; ``None`` once it is no longer in the mailbox."""
        response = self._call("GET", f"{self.path}/messages/{message_id}/$value", missing=True)
        return None if response is None else response.content

    def send_mime(self, raw: bytes) -> None:
        """Send the email ``raw`` (one that ``fits_one_request``) as it was written."""
        self._call("POST", f"{self.path}/sendMail", **_mime(raw))

    def send_draft(
        self, raw: bytes, files: Sequence[composing.File], *, message_id: str, bcc: Sequence[composing.Address] = ()
    ) -> None:
        """Send the email ``raw``, whose Message-ID is ``message_id``, with ``files`` attached and ``bcc`` as its
        Bcc: a draft, its ``bccRecipients`` (the documented field of a draft), its files and its sending. Nothing more
        when an earlier try already sent it; the drafts an earlier try left, taken out. A draft that cannot be completed
        is taken out and nothing leaves."""
        if self._went_out_before(message_id):
            return
        draft = _field(_json(self._call("POST", f"{self.path}/messages", **_mime(raw))), "id")
        try:
            if bcc:
                blind = [{"emailAddress": {"address": address, "name": name}} for name, address in bcc]
                self._call("PATCH", f"{self.path}/messages/{draft}", json={"bccRecipients": blind})
            for file in files:
                self._attach(draft, file)
        except Exception:
            self._discard(draft)
            raise
        try:
            self._call("POST", f"{self.path}/messages/{draft}/send")
        except Unreachable:
            raise  # whether it left is not known: the draft stays, and the next try finds it by its Message-ID
        except MailServerError:
            self._discard(draft)
            raise

    def _went_out_before(self, message_id: str) -> bool:
        wanted = f"<{message_id}>".replace("'", "''")
        params = {"$filter": f"internetMessageId eq '{wanted}'", "$select": "id,isDraft"}
        found = _field(_json(self._call("GET", f"{self.path}/messages", params=params)), "value")
        try:
            earlier = [(entry["id"], entry["isDraft"]) for entry in found]
        except (KeyError, TypeError):
            raise Unreachable(str(UNREADABLE)) from None
        if any(not is_draft for _id, is_draft in earlier):
            return True
        for draft, _is_draft in earlier:
            self._discard(draft)
        return False

    def _attach(self, draft: str, file: composing.File) -> None:
        attachments = f"{self.path}/messages/{draft}/attachments"
        content = base64.b64encode(file.content).decode()
        attached = {"name": file.name, "contentType": file.content_type, "contentBytes": content}
        body = json.dumps({"@odata.type": "#microsoft.graph.fileAttachment", **attached}).encode()
        if len(body) <= ONE_REQUEST_MAX:
            self._call("POST", attachments, content=body, headers={"Content-Type": "application/json"})
            return
        item = {"attachmentType": "file", "name": file.name, "size": len(file.content), "contentType": file.content_type}
        session = _json(self._call("POST", f"{attachments}/createUploadSession", json={"AttachmentItem": item}))
        self._upload(_field(session, "uploadUrl"), file.content)

    def _upload(self, url: str, content: bytes) -> None:
        """Upload ``content`` to the session at ``url``, part by part; the session's address is its own credential,
        so the access token is not sent to it."""
        for start in range(0, len(content), UPLOAD_CHUNK):
            chunk = content[start : start + UPLOAD_CHUNK]
            span = f"bytes {start}-{start + len(chunk) - 1}/{len(content)}"
            response = self._send("PUT", url, "", content=chunk, headers={"Content-Range": span})
            if not response.is_success:
                raise _failure(response)

    def _discard(self, draft: str) -> None:
        try:
            self._call("DELETE", f"{self.path}/messages/{draft}")
        except MailServerError as failure:
            # The email reports the failure that stopped it; this one only tells the platform.
            logger.warning("A draft that could not be sent stayed in its mailbox: %s", failure.message)

    def _call(self, method: str, url: str, *, missing: bool = False, **kwargs) -> httpx.Response | None:
        response = self._send(method, url, self._access or self._renewed(force=False), **kwargs)
        if response.status_code == 401:
            response = self._send(method, url, self._renewed(force=True), **kwargs)
        if response.is_success:
            return response
        if missing and response.status_code == 404:
            return None
        raise _failure(response)

    def _renewed(self, *, force: bool) -> str:
        self._access, renewed = microsoft.token(self._grant, force=force)
        if renewed is not None:
            self._grant = renewed
            self._keep(renewed)
        return self._access

    def _send(self, method: str, url: str, access: str, *, prefer: str = "", **kwargs) -> httpx.Response:
        """One request; a patient mailbox's read is asked again after a short wait Graph asks for, at most ``TRIES``
        times."""
        headers = {**kwargs.pop("headers", {}), "Prefer": ", ".join(filter(None, (_IMMUTABLE, prefer)))}
        if access:
            headers["Authorization"] = f"Bearer {access}"
        for _attempt in range(TRIES - 1 if self._patient and method == "GET" else 0):
            response = self._request(method, url, headers, kwargs)
            wait = _wait_asked(response)
            if wait is None:
                return response
            time.sleep(wait)
        return self._request(method, url, headers, kwargs)

    def _request(self, method: str, url: str, headers: dict, kwargs: dict) -> httpx.Response:
        try:
            return self._client.request(method, url, headers=headers, **kwargs)
        except httpx.HTTPError as error:
            raise Unreachable(str(error) or type(error).__name__) from error


def _mime(raw: bytes) -> dict:
    return {"content": base64.b64encode(raw), "headers": {"Content-Type": "text/plain"}}


def _json(response: httpx.Response) -> dict:
    """What Graph answered, read: a server that does not answer when it cannot be."""
    try:
        body = response.json()
    except ValueError:
        body = None
    if not isinstance(body, dict):
        raise Unreachable(str(UNREADABLE))
    return body


def _field(body: dict, name: str):
    if name not in body:
        raise Unreachable(str(UNREADABLE))
    return body[name]


def _page(body: dict) -> Page:
    try:
        entries = body.get("value", [])
        added = [(entry["id"], dt.datetime.fromisoformat(entry["receivedDateTime"])) for entry in entries if "@removed" not in entry]
        removed = [entry["id"] for entry in entries if "@removed" in entry]
        return Page(added, removed, body.get("@odata.deltaLink", ""))
    except (KeyError, TypeError, ValueError):
        raise Unreachable(str(UNREADABLE)) from None


def _wait_asked(response: httpx.Response) -> int | None:
    """The seconds Graph asks to wait before asking again, when it is busy and asks for a short wait."""
    asked = response.headers.get("Retry-After", "")
    if response.status_code not in _BUSY or not asked.isdigit() or int(asked) > WAIT_MOST:
        return None
    return int(asked)


def _said(response: httpx.Response) -> tuple[str, str]:
    """Graph's code of the failure, and its words."""
    try:
        error = response.json().get("error") or {}
    except ValueError:
        error = {}
    if not isinstance(error, dict):
        error = {}
    return error.get("code", ""), error.get("message") or response.reason_phrase or str(response.status_code)


def _failure(response: httpx.Response) -> MailServerError:
    code, said = _said(response)
    status = response.status_code
    if status == 410 or code == "SyncStateNotFound":
        return SyncGone(said)
    if status == 401:
        return PasswordRejected(said)
    if status in (403, 404) and code != "MailboxNotEnabledForRESTAPI":
        return NoAccess(said)
    if status in (408, 429) or status >= 500:
        return Unreachable(said)
    return Refused(said)
