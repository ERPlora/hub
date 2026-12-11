"""A Microsoft mailbox through Microsoft Graph: what reading it, opening an email whole and sending from it ask Graph,
outside any transaction, with the access token ``microsoft`` gives for the account's grant.

The mailbox is the signed-in person's own (``me``) or a shared one they have access to (``users/<address>``). Every
request asks for immutable ids (``Prefer: IdType="ImmutableId"``): an email keeps its id when it moves. A folder is
read by its changes (``messages/delta``): the first time, what it received since a day; then, from the link the last
reading ended with, what came and what left. An email comes whole in MIME (``$value``) and leaves in MIME: in one
``sendMail`` up to ``ONE_REQUEST_MAX``, larger as a draft whose files are uploaded (an upload session past
``ONE_REQUEST_MAX``) and then sent. Microsoft keeps in Sent Items what leaves both ways.

An access token Graph no longer takes is renewed once (``microsoft.token``), and a grant Microsoft renews goes to
``keep`` at once. What Graph refuses is ``mailserver``'s error, with Microsoft's words: a grant refused,
``PasswordRejected``; Graph busy or silent (408, 429, 5xx, no answer), ``Unreachable``, after waiting once more what
it asks when that is short; anything else, ``Refused``; a link of a reading Microsoft no longer has, ``SyncGone``.
"""

import base64
import datetime as dt
import logging
import time
from collections.abc import Callable, Iterator, Sequence
from dataclasses import dataclass

import httpx
from django.conf import settings

from apps.email_inbox import composing, microsoft
from apps.email_inbox.mailserver import MailServerError, PasswordRejected, Refused, Unreachable

logger = logging.getLogger(__name__)

#: The largest email, or file, one request carries: Graph takes 4 MB a request, and base64 makes 3 MB four.
ONE_REQUEST_MAX = 3 * 1024 * 1024
#: Each part of a file uploaded in a session: a multiple of 320 KiB, as Microsoft asks, under a request's 4 MB.
UPLOAD_CHUNK = 10 * 320 * 1024
#: Emails a page of a folder's changes brings.
PAGE = 50
#: The longest wait Graph may ask for that is waited for before asking again, in seconds; and how many times it is.
WAIT_MOST = 30
TRIES = 3
_BUSY = frozenset({429, 503, 504})
_IMMUTABLE = 'IdType="ImmutableId"'


class SyncGone(Refused):
    """Microsoft no longer has the link where the reading of a folder was left: it starts again."""


@dataclass(frozen=True)
class Page:
    """A page of a folder's changes: the emails new to it (or changed), with when the mailbox received each; those that
    left it; and, on the last page, the link the next reading starts from."""

    added: list[tuple[str, dt.datetime]]
    removed: list[str]
    delta_link: str = ""


def mailbox_path(address: str, signed_in_as: str) -> str:
    """Where Graph has the mailbox ``address`` for whoever signed in as ``signed_in_as``."""
    return "me" if address.casefold() == signed_in_as.casefold() else f"users/{address}"


class Mailbox:
    """The mailbox ``address``, reached with the grant ``grant`` left by the sign-in of ``signed_in_as``; a grant
    Microsoft renews goes to ``keep``. Used inside ``with``, which holds its connection to Graph."""

    def __init__(self, address: str, signed_in_as: str, grant: str, keep: Callable[[str], None]):
        self.path = mailbox_path(address, signed_in_as)
        self._grant, self._keep = grant, keep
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
            body = self._call("GET", url, params=params, prefer=f"odata.maxpagesize={PAGE}").json()
            entries = body.get("value", [])
            added = [(entry["id"], _moment(entry)) for entry in entries if "@removed" not in entry]
            removed = [entry["id"] for entry in entries if "@removed" in entry]
            yield Page(added, removed, body.get("@odata.deltaLink", ""))
            url, params = body.get("@odata.nextLink", ""), None

    def mime(self, message_id: str) -> bytes | None:
        """The email ``message_id`` whole, in MIME; ``None`` once it is no longer in the mailbox."""
        response = self._call("GET", f"{self.path}/messages/{message_id}/$value", missing=True)
        return None if response is None else response.content

    def send_mime(self, raw: bytes) -> None:
        """Send the email ``raw`` (``ONE_REQUEST_MAX`` at most) as it was written."""
        self._call("POST", f"{self.path}/sendMail", **_mime(raw))

    def send_draft(self, raw: bytes, files: Sequence[composing.File]) -> None:
        """Send the email ``raw`` with ``files`` attached: a draft, its files and its sending. A draft whose files
        could not be uploaded is taken out again."""
        draft = self._call("POST", f"{self.path}/messages", **_mime(raw)).json()["id"]
        try:
            for file in files:
                self._attach(draft, file)
        except MailServerError:
            self._discard(draft)
            raise
        self._call("POST", f"{self.path}/messages/{draft}/send")

    def _attach(self, draft: str, file: composing.File) -> None:
        attachments = f"{self.path}/messages/{draft}/attachments"
        if len(file.content) <= ONE_REQUEST_MAX:
            content = base64.b64encode(file.content).decode()
            attached = {"name": file.name, "contentType": file.content_type, "contentBytes": content}
            self._call("POST", attachments, json={"@odata.type": "#microsoft.graph.fileAttachment", **attached})
            return
        item = {"attachmentType": "file", "name": file.name, "size": len(file.content), "contentType": file.content_type}
        session = self._call("POST", f"{attachments}/createUploadSession", json={"AttachmentItem": item}).json()
        self._upload(session["uploadUrl"], file.content)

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
            # The upload's failure is the one the email reports; this one only tells the platform.
            logger.warning("A draft whose files could not be uploaded stayed in its mailbox: %s", failure.message)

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
        """One request, asked again after a short wait Graph asks for, at most ``TRIES`` times."""
        headers = {**kwargs.pop("headers", {}), "Prefer": ", ".join(filter(None, (_IMMUTABLE, prefer)))}
        if access:
            headers["Authorization"] = f"Bearer {access}"
        for _attempt in range(TRIES - 1):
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


def _moment(entry: dict) -> dt.datetime:
    return dt.datetime.fromisoformat(entry["receivedDateTime"])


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
    if status in (408, 429) or status >= 500:
        return Unreachable(said)
    return Refused(said)
