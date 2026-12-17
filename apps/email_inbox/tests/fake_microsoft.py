"""Microsoft as the inbox's tests see it over HTTP (respx): the sign-in's token endpoint and Graph's mail, with the
mailboxes kept in memory. Never a real account, and nothing reaches the network: a request nothing here answers fails
the test.

- ``authorize(page, user)`` plays Microsoft's page at the address a sign-in opened: ``user`` signs in (``personal``,
  with an account of Outlook.com), and the page comes back with a code for it and the sign-in's state. ``access`` names the
  shared mailboxes that person may open. ``grant(user)`` does the whole sign-in and gives the grant it leaves: msal's
  token cache, serialized.
- The token endpoint redeems each code once, renews an access token with a refresh token it gave, and gives a new
  refresh token each time; ``answer_code`` and ``answer_token`` make its next answer to a code or to a renewal whatever a
  test needs (a refusal, a 503).
- Graph serves each mailbox's inbox and sent items (``messages/delta`` and ``$value``) with immutable ids, sends
  (``sendMail``, and a draft with its attachments and upload sessions) and refuses a mailbox to whoever has no access
  to it; ``answer_graph`` makes the next answer of a path whatever a test needs, before or after doing what it asks. A
  request of 3 MB or more is refused, as Graph documents it, and one without ``Prefer: IdType="ImmutableId"`` fails the
  test.
- Every request is in ``requests``.
"""

import base64
import datetime as dt
import itertools
import json
import re
from dataclasses import dataclass, field
from email import message_from_bytes, policy
from urllib.parse import parse_qs, unquote, urlsplit

import httpx
import msal
import pytest
import respx

CLIENT_ID = "hub-application"
CLIENT_SECRET = "hub-application-secret"
AUTHORITY = "https://login.microsoftonline.com/common"
GRAPH = "https://graph.microsoft.com/v1.0"
UPLOADS = "https://outlook.office.com/api/v2.0/uploads"
REDIRECT = "https://hubs.example/auth/microsoft/callback"
#: The permissions the sign-in asks for (msal adds openid, profile and offline_access by itself).
SCOPES = [
    f"https://graph.microsoft.com/{scope}"
    for scope in ("Mail.ReadWrite", "Mail.ReadWrite.Shared", "Mail.Send", "Mail.Send.Shared")
]
#: The largest request Graph takes in one go, as Microsoft documents it: under 3 MB.
REQUEST_MAX = 3 * 1024 * 1024
IMMUTABLE = 'IdType="ImmutableId"'
FOLDERS = ("inbox", "sentitems", "drafts")
DENIED = "Access is denied. Check credentials and try again."
NOT_ENABLED = "The mailbox is either inactive, soft-deleted, or is hosted on-premise."
EXPIRED = "Access token has expired or is not yet valid."
#: The tenant of every personal account of Microsoft (Outlook.com, Hotmail, Live).
PERSONAL_TENANT = "9188040d-6c67-4c5b-b112-36a304b66dad"


def _b64(data: dict) -> str:
    return base64.urlsafe_b64encode(json.dumps(data).encode()).rstrip(b"=").decode()


def graph_error(status: int, code: str, message: str, headers: dict | None = None) -> httpx.Response:
    return httpx.Response(status, json={"error": {"code": code, "message": message}}, headers=headers)


def token_error(error: str, description: str, *, status: int = 400, suberror: str = "") -> httpx.Response:
    body = {"error": error, "error_description": description, **({"suberror": suberror} if suberror else {})}
    return httpx.Response(status, json=body)


@dataclass
class Item:
    id: str
    raw: bytes
    received: dt.datetime
    #: The change of the mailbox it entered its folder at.
    change: int
    attachments: list[tuple[str, str, bytes]] = field(default_factory=list)
    #: A draft's Bcc, as a PATCH of its ``bccRecipients`` left it.
    bcc: list[str] = field(default_factory=list)


class FakeMailbox:
    """One mailbox: its folders, what left each and since which change, and whether a folder forgot its changes."""

    def __init__(self, fake: FakeMicrosoft, address: str):
        self.fake, self.address = fake, address
        self.folders: dict[str, dict[str, Item]] = {name: {} for name in FOLDERS}
        self.removed: dict[str, list[tuple[int, str]]] = {name: [] for name in FOLDERS}
        self.forgotten: set[str] = set()

    def add(self, folder: str, raw: bytes, received: dt.datetime | None = None) -> str:
        item_id = f"AAkALg{next(self.fake.ids)}-imm"
        moment = received or dt.datetime.now(dt.UTC)
        self.folders[folder][item_id] = Item(item_id, raw, moment, self.fake.next_change())
        return item_id

    def remove(self, folder: str, item_id: str) -> None:
        del self.folders[folder][item_id]
        self.removed[folder].append((self.fake.next_change(), item_id))

    def messages(self, folder: str) -> list[Item]:
        return list(self.folders[folder].values())

    def find(self, item_id: str) -> tuple[str, Item] | None:
        return next(((name, items[item_id]) for name, items in self.folders.items() if item_id in items), None)


@dataclass(frozen=True)
class _Call:
    """A request to Graph, once its caller is known: whose mailbox, the rest of its path and what matched in it."""

    request: httpx.Request
    mailbox: FakeMailbox
    match: re.Match


class FakeMicrosoft:
    """Microsoft at ``authority`` (its sign-in) and ``graph`` (its mail), the upload sessions at ``uploads``: Microsoft's
    own addresses in pytest, this machine's for the browser tests (``fake_microsoft_server``)."""

    def __init__(self, router: respx.Router, *, authority=AUTHORITY, graph=GRAPH, uploads=UPLOADS):
        self.authority, self.graph, self.uploads = authority, graph, uploads
        self.mailboxes: dict[str, FakeMailbox] = {}
        self.access: dict[str, set[str]] = {}
        self.requests: list[httpx.Request] = []
        #: What sendMail and a sent draft handed over: ``(mailbox, raw)``.
        self.sent: list[tuple[str, bytes]] = []
        #: The Bcc of each draft sent, by address.
        self.blind: list[list[str]] = []
        self.refreshes = 0
        #: How many times Microsoft's sign-in addresses were asked for.
        self.discoveries = 0
        #: How long the access tokens given from now on last.
        self.expires_in = 3600
        self.ids = itertools.count(1)
        self._change = itertools.count(1)
        self.change = 0
        self._access_tokens: dict[str, str] = {}
        self._refresh_tokens: dict[str, tuple[str, str, str]] = {}
        self._codes: dict[str, tuple[str, str, str]] = {}
        self._code_answers: list[httpx.Response | Exception] = []
        self._discovery_answers: list[httpx.Response | Exception] = []
        self._token_answers: list[httpx.Response | Exception] = []
        self._graph_answers: list[tuple[str, httpx.Response | Exception, bool]] = []
        self._listings: dict[str, tuple[list[dict], str]] = {}
        self._uploads: dict[str, dict] = {}
        router.get(f"{authority}/v2.0/.well-known/openid-configuration").mock(side_effect=self._discovery)
        router.post(f"{authority}/oauth2/v2.0/token").mock(side_effect=self._token)
        router.route(url__startswith=graph).mock(side_effect=self._graph)
        router.put(url__startswith=uploads).mock(side_effect=self._upload)

    # What a test sets up

    def mailbox(self, address: str) -> FakeMailbox:
        return self.mailboxes.setdefault(address.casefold(), FakeMailbox(self, address))

    def authorize(self, page: str, user: str, *, access: tuple[str, ...] = (), personal: bool = False) -> dict:
        """Microsoft's page at the address ``page`` a sign-in opened: ``user`` signs in, with access to the shared
        mailboxes ``access``, and it comes back with a code and the sign-in's state."""
        self.mailbox(user)
        self.access[user.casefold()] = {address.casefold() for address in access}
        code = f"code-{next(self.ids)}"
        asked = {key: values[0] for key, values in parse_qs(urlsplit(page).query).items()}
        # The page puts in the id token the nonce it was sent (msal sends its hash).
        self._codes[code] = (user, asked["nonce"], PERSONAL_TENANT if personal else "tenant")
        return {"code": code, "state": asked["state"]}

    def grant(self, user: str, *, access: tuple[str, ...] = ()) -> str:
        """``user`` signed in, with access to the shared mailboxes ``access``: the grant msal leaves, serialized."""
        cache, start = msal.SerializableTokenCache(), len(self.requests)
        with httpx.Client() as client:
            app = msal.ConfidentialClientApplication(
                CLIENT_ID,
                client_credential=CLIENT_SECRET,
                authority=self.authority,
                token_cache=cache,
                http_client=client,
                instance_discovery=False,
            )
            flow = app.initiate_auth_code_flow(SCOPES, redirect_uri=REDIRECT, response_mode="form_post")
            answer = self.authorize(flow["auth_uri"], user, access=access)
            assert "access_token" in app.acquire_token_by_auth_code_flow(flow, answer)
        del self.requests[start:]
        return cache.serialize()

    def answer_discovery(self, answer: httpx.Response | Exception) -> None:
        """The next answer to the sign-in addresses being asked for; an exception, a request that never got one."""
        self._discovery_answers.append(answer)

    def answer_code(self, answer: httpx.Response | Exception) -> None:
        """The token endpoint's next answer to a code; an exception, a request that never got one."""
        self._code_answers.append(answer)

    def answer_token(self, answer: httpx.Response | Exception) -> None:
        """The token endpoint's next answer to a renewal; an exception, a request that never got one."""
        self._token_answers.append(answer)

    def answer_graph(
        self, path: str, answer: httpx.Response | Exception, *, method: str = "", done: bool = False
    ) -> None:
        """The next answer of Graph to a request whose path holds ``path`` (and of ``method``, if given); an
        exception, a request that never got one. ``done``: Graph does what it asks all the same, and only its answer
        is lost."""
        self._graph_answers.append((f"{method} {path}" if method else path, answer, done))

    def expire_access_tokens(self) -> None:
        """Every access token given so far stops working, as one revoked or past its time."""
        self._access_tokens.clear()

    def revoke(self) -> None:
        """Every permission given so far is withdrawn: its access tokens and its refresh tokens stop working."""
        self._access_tokens.clear()
        self._refresh_tokens.clear()

    def forget_changes(self, address: str, folder: str) -> None:
        """The delta links of ``folder`` given so far stop working (``SyncStateNotFound``)."""
        self.mailbox(address).forgotten.add(folder)

    def graph_requests(self) -> list[httpx.Request]:
        return [request for request in self.requests if str(request.url).startswith(self.graph)]

    def next_change(self) -> int:
        self.change = next(self._change)
        return self.change

    # The sign-in

    def _discovery(self, request: httpx.Request) -> httpx.Response:
        self.discoveries += 1
        if self._discovery_answers:
            return _given(self._discovery_answers.pop(0))
        return httpx.Response(
            200,
            json={
                "authorization_endpoint": f"{self.authority}/oauth2/v2.0/authorize",
                "token_endpoint": f"{self.authority}/oauth2/v2.0/token",
                "issuer": "https://login.microsoftonline.com/{tenantid}/v2.0",
            },
        )

    def _token(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        form = {key: values[0] for key, values in parse_qs(request.content.decode()).items()}
        if form.get("client_secret") != CLIENT_SECRET:
            return token_error("invalid_client", "AADSTS7000215: Invalid client secret provided.", status=401)
        if form["grant_type"] == "authorization_code":
            return self._redeemed(form)
        self.refreshes += 1
        if self._token_answers:
            return _given(self._token_answers.pop(0))
        given = self._refresh_tokens.get(form["refresh_token"])
        if given is None:
            return token_error("invalid_grant", "AADSTS9002313: Invalid request.\r\nTrace ID: 1", suberror="bad_token")
        # An access token carries every permission given, whatever the renewal asked for.
        user, scope, tenant = given
        return self._issued(user, scope, tenant=tenant)

    def _redeemed(self, form: dict) -> httpx.Response:
        if self._code_answers:
            return _given(self._code_answers.pop(0))
        if form["code"] not in self._codes:
            return token_error("invalid_grant", "AADSTS54005: OAuth2 Authorization code was already redeemed.")
        user, nonce, tenant = self._codes.pop(form["code"])
        return self._issued(user, form["scope"], nonce=nonce, tenant=tenant)

    def _issued(self, user: str, scope: str, *, nonce: str = "", tenant: str = "tenant") -> httpx.Response:
        number = next(self.ids)
        access, refresh = f"access-{number}", f"refresh-{number}"
        self._access_tokens[access], self._refresh_tokens[refresh] = user, (user, scope, tenant)
        now = int(dt.datetime.now(dt.UTC).timestamp())
        claims = {"aud": CLIENT_ID, "iss": f"https://login.microsoftonline.com/{tenant}/v2.0", "tid": tenant}
        claims |= {"oid": f"oid-{user}", "preferred_username": user, "iat": now, "nbf": now, "exp": now + 3600}
        claims |= {"nonce": nonce} if nonce else {}
        return httpx.Response(
            200,
            json={
                "token_type": "Bearer",
                "scope": scope,
                "expires_in": self.expires_in,
                "access_token": access,
                "refresh_token": refresh,
                "id_token": f"{_b64({'alg': 'none'})}.{_b64(claims)}.",
                "client_info": _b64({"uid": f"oid-{user}", "utid": tenant}),
            },
        )

    # Graph

    def _graph(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        assert IMMUTABLE in request.headers.get("prefer", ""), f"{request.method} {request.url} asks for no immutable ids"
        path = urlsplit(str(request.url)).path.removeprefix("/v1.0/")
        injected = self._injected(request.method, path)
        if injected is None:
            return self._answered(request, path)
        answer, done = injected
        if done:
            self._answered(request, path)
        if isinstance(answer, Exception):
            raise answer
        return answer

    def _injected(self, method: str, path: str) -> tuple[httpx.Response | Exception, bool] | None:
        for index, (fragment, answer, done) in enumerate(self._graph_answers):
            wanted, _, rest = fragment.partition(" ")
            if fragment in path or (rest and wanted == method and rest in path):
                del self._graph_answers[index]
                return answer, done
        return None

    def _answered(self, request: httpx.Request, path: str) -> httpx.Response:
        user = self._access_tokens.get(request.headers.get("authorization", "").removeprefix("Bearer "))
        if user is None:
            return graph_error(401, "InvalidAuthenticationToken", EXPIRED)
        owner, rest = _owner_and_rest(path, user)
        refused = self._refusal(user, owner)
        if refused is not None:
            return refused
        return self._route(request, self.mailboxes[owner.casefold()], rest)

    def _refusal(self, user: str, owner: str) -> httpx.Response | None:
        if owner.casefold() not in self.mailboxes:
            return graph_error(404, "MailboxNotEnabledForRESTAPI", NOT_ENABLED)
        if owner.casefold() != user.casefold() and owner.casefold() not in self.access.get(user.casefold(), set()):
            return graph_error(403, "ErrorAccessDenied", DENIED)
        return None

    def _route(self, request: httpx.Request, mailbox: FakeMailbox, rest: str) -> httpx.Response:
        for method, pattern, handler in self._ROUTES:
            match = re.fullmatch(pattern, rest)
            if match and method == request.method:
                if len(request.content) >= REQUEST_MAX:
                    return graph_error(413, "ErrorRequestEntityTooLarge", "The request is too large.")
                return handler(self, _Call(request, mailbox, match))
        return graph_error(400, "BadRequest", f"Unsupported request {request.method} {rest}")

    def _folder(self, call: _Call) -> httpx.Response:
        return httpx.Response(200, json={"id": call.match["folder"]})

    def _delta(self, call: _Call) -> httpx.Response:
        folder, query = call.match["folder"], parse_qs(call.request.url.query.decode())
        if "$skiptoken" in query:
            return self._page(call, *self._listings.pop(query["$skiptoken"][0]))
        if "$deltatoken" in query:
            if folder in call.mailbox.forgotten:
                return graph_error(410, "SyncStateNotFound", "The sync state generation is not found.")
            since = int(query["$deltatoken"][0])
            return self._page(call, _changes(call.mailbox, folder, since), str(self.change))
        start = _since(query["$filter"][0])
        listed = [_entry(item) for item in call.mailbox.messages(folder) if item.received >= start]
        return self._page(call, listed, str(self.change))

    def _page(self, call: _Call, entries: list[dict], token: str) -> httpx.Response:
        size = int(re.search(r"odata\.maxpagesize=(\d+)", call.request.headers.get("prefer", "")).group(1))
        base = str(call.request.url).split("?", 1)[0]
        body: dict = {"value": entries[:size]}
        if len(entries) > size:
            skip = f"skip-{next(self.ids)}"
            self._listings[skip] = (entries[size:], token)
            body["@odata.nextLink"] = f"{base}?$skiptoken={skip}"
        else:
            body["@odata.deltaLink"] = f"{base}?$deltatoken={token}"
        return httpx.Response(200, json=body)

    def _value(self, call: _Call) -> httpx.Response:
        found = call.mailbox.find(call.match["id"])
        if found is None:
            return graph_error(404, "ErrorItemNotFound", "The specified object was not found in the store.")
        return httpx.Response(200, content=found[1].raw, headers={"content-type": "text/plain"})

    def _send_mail(self, call: _Call) -> httpx.Response:
        raw = _mime_of(call.request)
        call.mailbox.add("sentitems", raw)
        self.sent.append((call.mailbox.address, raw))
        return httpx.Response(202)

    def _draft(self, call: _Call) -> httpx.Response:
        return httpx.Response(201, json={"id": call.mailbox.add("drafts", _mime_of(call.request))})

    def _attach(self, call: _Call) -> httpx.Response:
        sent = json.loads(call.request.content)
        file = (sent["name"], sent["contentType"], base64.b64decode(sent["contentBytes"]))
        call.mailbox.folders["drafts"][call.match["id"]].attachments.append(file)
        return httpx.Response(201, json={"id": f"attachment-{next(self.ids)}"})

    def _upload_session(self, call: _Call) -> httpx.Response:
        item = json.loads(call.request.content)["AttachmentItem"]
        session = f"session-{next(self.ids)}"
        self._uploads[session] = {"mailbox": call.mailbox, "draft": call.match["id"], "item": item, "data": b""}
        return httpx.Response(201, json={"uploadUrl": f"{self.uploads}/{session}", "nextExpectedRanges": ["0-"]})

    def _update(self, call: _Call) -> httpx.Response:
        draft = call.mailbox.folders["drafts"][call.match["id"]]
        recipients = json.loads(call.request.content).get("bccRecipients", [])
        draft.bcc = [recipient["emailAddress"]["address"] for recipient in recipients]
        return httpx.Response(200, json={"id": draft.id})

    def _send_draft(self, call: _Call) -> httpx.Response:
        draft = call.mailbox.folders["drafts"].pop(call.match["id"])
        self.blind.append(draft.bcc)
        whole = message_from_bytes(draft.raw, policy=policy.default)
        for name, content_type, content in draft.attachments:
            maintype, subtype = content_type.split("/", 1)
            whole.add_attachment(content, maintype=maintype, subtype=subtype, filename=name)
        raw = whole.as_bytes()
        call.mailbox.add("sentitems", raw)
        self.sent.append((call.mailbox.address, raw))
        return httpx.Response(202)

    def _search(self, call: _Call) -> httpx.Response:
        query = parse_qs(call.request.url.query.decode())
        wanted = re.fullmatch(r"internetMessageId eq '(.*)'", query["$filter"][0]).group(1).replace("''", "'")
        found = [
            {"id": item.id, "isDraft": folder == "drafts"}
            for folder, items in call.mailbox.folders.items()
            for item in items.values()
            if message_from_bytes(item.raw, policy=policy.default)["Message-ID"] == wanted
        ]
        return httpx.Response(200, json={"value": found})

    def _delete(self, call: _Call) -> httpx.Response:
        found = call.mailbox.find(call.match["id"])
        if found is not None:
            call.mailbox.remove(found[0], call.match["id"])
        return httpx.Response(204)

    _ROUTES = (
        ("GET", r"mailFolders/(?P<folder>\w+)", _folder),
        ("GET", r"mailFolders/(?P<folder>\w+)/messages/delta", _delta),
        ("GET", r"messages/(?P<id>[^/]+)/\$value", _value),
        ("POST", r"sendMail", _send_mail),
        ("GET", r"messages", _search),
        ("POST", r"messages", _draft),
        ("POST", r"messages/(?P<id>[^/]+)/attachments", _attach),
        ("POST", r"messages/(?P<id>[^/]+)/attachments/createUploadSession", _upload_session),
        ("POST", r"messages/(?P<id>[^/]+)/send", _send_draft),
        ("PATCH", r"messages/(?P<id>[^/]+)", _update),
        ("DELETE", r"messages/(?P<id>[^/]+)", _delete),
    )

    def _upload(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if "authorization" in request.headers:
            return graph_error(401, "InvalidAuthenticationToken", "An upload URL takes no Authorization header.")
        session = self._uploads[urlsplit(str(request.url)).path.rsplit("/", 1)[-1]]
        first, last, total = map(int, re.fullmatch(r"bytes (\d+)-(\d+)/(\d+)", request.headers["content-range"]).groups())
        if first != len(session["data"]) or last - first + 1 != len(request.content) or len(request.content) >= REQUEST_MAX:
            return graph_error(416, "InvalidRange", "The range is not the one expected.")
        session["data"] += request.content
        if len(session["data"]) < total:
            return httpx.Response(200, json={"nextExpectedRanges": [f"{len(session['data'])}-"]})
        item = session["item"]
        draft = session["mailbox"].folders["drafts"][session["draft"]]
        draft.attachments.append((item["name"], item["contentType"], session["data"]))
        return httpx.Response(201)


def _given(answer: httpx.Response | Exception) -> httpx.Response:
    """An answer a test gave: the response, or the exception of a request that never got one."""
    if isinstance(answer, Exception):
        raise answer
    return answer


def _owner_and_rest(path: str, user: str) -> tuple[str, str]:
    if path.startswith("me/"):
        return user, path.removeprefix("me/")
    _users, owner, rest = path.split("/", 2)
    return unquote(owner), rest


def _entry(item: Item) -> dict:
    return {"id": item.id, "receivedDateTime": item.received.strftime("%Y-%m-%dT%H:%M:%SZ")}


def _changes(mailbox: FakeMailbox, folder: str, since: int) -> list[dict]:
    added = [_entry(item) for item in mailbox.messages(folder) if item.change > since]
    gone = [{"id": item_id, "@removed": {"reason": "deleted"}} for change, item_id in mailbox.removed[folder] if change > since]
    return added + gone


def _since(condition: str) -> dt.datetime:
    moment = re.fullmatch(r"receivedDateTime ge (\S+)", condition).group(1)
    return dt.datetime.fromisoformat(moment)


def _mime_of(request: httpx.Request) -> bytes:
    assert request.headers["content-type"] == "text/plain"
    return base64.b64decode(request.content)


@pytest.fixture
def fake_microsoft(settings):
    """Microsoft for the test, and ERPlora's application at it."""
    # Imported here: the browser tests' fake Microsoft (fake_microsoft_server) loads this module without Django.
    from apps.email_inbox import microsoft

    settings.MICROSOFT_CLIENT_ID, settings.MICROSOFT_CLIENT_SECRET = CLIENT_ID, CLIENT_SECRET
    microsoft.HTTP_CACHE.clear()
    with respx.mock(assert_all_called=False) as router:
        yield FakeMicrosoft(router)
    microsoft.HTTP_CACHE.clear()
