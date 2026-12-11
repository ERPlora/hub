"""Microsoft for the browser tests: the fake of ``fake_microsoft`` served over HTTPS on this machine with the fake mail
servers' certificate (``fake_mail --microsoft-port``), so the e2e stack's Hub, given its addresses by
``config.settings_e2e``, signs in, reads and sends through it as it would through Microsoft. Never a real account.

Its page of sign-in answers at once, as the person a spec chose (``POST /_fake/sign-in``): back to the Hub with a code,
or with the refusal of an organization that asks for an administrator's approval. A spec also drops an email into a
mailbox (``POST /_fake/deliver``), withdraws every permission given (``POST /_fake/revoke``) and reads what was sent
(``GET /_fake/sent``).
"""

import json
import ssl
import threading
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlencode, urlsplit

import httpx
import respx

from apps.email_inbox.tests.fake_imap import HOST
from apps.email_inbox.tests.fake_microsoft import FakeMicrosoft
from base.tests.quiet_server import QuietServer

AUTHORIZE = "/common/oauth2/v2.0/authorize"
#: What an organization that asks for an administrator's approval answers, as Microsoft words it.
REFUSALS = {
    "admin_approval": ("consent_required", "AADSTS65001: The user or administrator has not consented to use the application."),
    "denied": ("access_denied", "AADSTS65004: User declined to consent to access the app."),
}


class _Handler(BaseHTTPRequestHandler):
    server: FakeMicrosoftServer

    def do_GET(self) -> None:
        self._answer()

    do_POST = do_PUT = do_DELETE = do_GET

    def log_message(self, *args) -> None:
        """Quiet: the stack's log is the Hub's."""

    def _answer(self) -> None:
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        with self.server.lock:
            response = self.server.answer(self.command, self.path, dict(self.headers), body)
        self.send_response(response.status_code)
        for name, value in response.headers.items():
            if name.lower() not in {"content-length", "transfer-encoding", "connection"}:
                self.send_header(name, value)
        self.send_header("Content-Length", str(len(response.content)))
        self.end_headers()
        self.wfile.write(response.content)


class FakeMicrosoftServer(QuietServer):
    """The fake Microsoft at ``https://<HOST>:<port>``, with the certificate of ``context``: its sign-in at ``/common``,
    its mail at ``/v1.0`` and its upload sessions at ``/uploads``."""

    def __init__(self, context: ssl.SSLContext, port: int):
        super().__init__((HOST, port), _Handler)
        self.socket = context.wrap_socket(self.socket, server_side=True)
        self.port = self.server_address[1]
        self.base = f"https://{HOST}:{self.port}"
        self.lock = threading.Lock()
        self.router = respx.Router(assert_all_called=False)
        self.fake = FakeMicrosoft(
            self.router, authority=f"{self.base}/common", graph=f"{self.base}/v1.0", uploads=f"{self.base}/uploads"
        )
        self.signing_in: dict = {}
        self._thread = threading.Thread(target=self.serve_forever, name="fake-microsoft", daemon=True)

    def start(self) -> FakeMicrosoftServer:
        self._thread.start()
        return self

    def stop(self) -> None:
        self.shutdown()
        self.server_close()
        self._thread.join()

    def answer(self, method: str, target: str, headers: dict, body: bytes) -> httpx.Response:
        path = urlsplit(target).path
        if path.startswith("/_fake/"):
            return self._control(method, path, body)
        if path == AUTHORIZE:
            return self._authorize(f"{self.base}{target}")
        try:
            return self.router.handler(httpx.Request(method, f"{self.base}{target}", headers=headers, content=body))
        except (respx.models.AllMockedAssertionError, KeyError):
            return httpx.Response(404, json={"error": {"code": "NotFound", "message": f"{method} {path}"}})

    def _authorize(self, page: str) -> httpx.Response:
        """Microsoft's page, as the person the spec chose signs in there: back to the Hub with a code, or refused."""
        asked = {key: values[0] for key, values in parse_qs(urlsplit(page).query).items()}
        chosen = self.signing_in
        if not chosen:
            return httpx.Response(409, text="No spec chose who signs in (POST /_fake/sign-in).")
        if chosen.get("refuse"):
            error, description = REFUSALS[chosen["refuse"]]
            back = {"error": error, "error_description": description, "state": asked["state"]}
        else:
            access = tuple(chosen.get("access", ()))
            back = self.fake.authorize(page, chosen["user"], access=access, personal=bool(chosen.get("personal")))
        return httpx.Response(302, headers={"Location": f"{asked['redirect_uri']}?{urlencode(back)}"})

    def _control(self, method: str, path: str, body: bytes) -> httpx.Response:
        told = json.loads(body or b"{}") if method == "POST" else {}
        if path == "/_fake/sign-in":
            self.signing_in = told
        elif path == "/_fake/deliver":
            self.fake.mailbox(told["mailbox"]).add("inbox", told["eml"].encode())
        elif path == "/_fake/revoke":
            self.fake.revoke()
        elif path == "/_fake/sent":
            sent = [{"mailbox": mailbox, "raw": raw.decode()} for mailbox, raw in self.fake.sent]
            return httpx.Response(200, json=sent)
        else:
            return httpx.Response(404)
        return httpx.Response(204)

