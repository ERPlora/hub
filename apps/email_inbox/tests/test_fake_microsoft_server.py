"""The fake Microsoft of the browser tests, as the Hub meets it over HTTPS."""

import datetime as dt
from email.message import EmailMessage
from urllib.parse import parse_qs, urlsplit

import httpx
import pytest

from apps.email_inbox import graph, mailserver, microsoft
from apps.email_inbox.tests.fake_mail import make_certificate
from apps.email_inbox.tests.fake_microsoft import CLIENT_ID, CLIENT_SECRET, REDIRECT
from apps.email_inbox.tests.fake_microsoft_server import FakeMicrosoftServer

USER = "ana@outlook.com"


@pytest.fixture
def served(tmp_path, monkeypatch, settings):
    certificate = make_certificate(tmp_path)
    monkeypatch.setenv("SSL_CERT_FILE", str(certificate.bundle))
    server = FakeMicrosoftServer(certificate.server_context(), 0).start()
    settings.MICROSOFT_CLIENT_ID, settings.MICROSOFT_CLIENT_SECRET = CLIENT_ID, CLIENT_SECRET
    settings.MICROSOFT_AUTHORITY, settings.MICROSOFT_GRAPH_URL = f"{server.base}/common", f"{server.base}/v1.0"
    microsoft.HTTP_CACHE.clear()
    yield server
    server.stop()
    microsoft.HTTP_CACHE.clear()


def told(server: FakeMicrosoftServer, path: str, payload: dict | None = None) -> httpx.Response:
    with httpx.Client(base_url=server.base) as client:
        return client.post(path, json=payload or {}) if payload is not None else client.get(path)


def signed_in(server: FakeMicrosoftServer, kind: str = "personal") -> tuple[dict, httpx.Response]:
    flow = microsoft.begin(REDIRECT, "state-1", kind, USER)
    return flow, httpx.get(flow["auth_uri"], follow_redirects=False)


def email(subject: str) -> bytes:
    message = EmailMessage()
    message["From"], message["To"], message["Subject"] = "carmen@correo.example", USER, subject
    message["Message-ID"] = f"<{subject.replace(' ', '-')}@correo.example>"
    message.set_content("Hola")
    return message.as_bytes()


def test_the_hub_signs_in_reads_and_sends_through_it(served):
    told(served, "/_fake/sign-in", {"user": USER, "personal": True})

    flow, page = signed_in(served)
    back = urlsplit(page.headers["location"])
    answer = {key: values[0] for key, values in parse_qs(back.query).items()}
    grant = microsoft.redeem(flow, answer)
    told(served, "/_fake/deliver", {"mailbox": USER, "eml": email("Cambiar mi cita").decode()})
    with graph.Mailbox(USER, grant.signed_in_as, grant.cache, lambda renewed: None) as mailbox:
        mailbox.probe()
        [changes] = list(mailbox.changes("inbox", "", dt.datetime.now(dt.UTC) - dt.timedelta(days=1)))
        mailbox.send_mime(email("Re Cambiar mi cita"))

    assert (page.status_code, f"{back.scheme}://{back.netloc}{back.path}") == (302, REDIRECT)
    assert (grant.signed_in_as, grant.personal, len(changes.added)) == (USER, True, 1)
    [sent] = told(served, "/_fake/sent").json()
    assert sent["mailbox"] == USER and "Subject: Re Cambiar mi cita" in sent["raw"]


def test_an_organization_that_asks_for_an_administrator_comes_back_refused(served):
    told(served, "/_fake/sign-in", {"user": "citas@salon.example", "refuse": "admin_approval"})

    _flow, page = signed_in(served, "work")

    answer = {key: values[0] for key, values in parse_qs(urlsplit(page.headers["location"]).query).items()}
    assert (answer["error"], answer["state"]) == ("consent_required", "state-1")
    assert answer["error_description"].startswith("AADSTS65001")


def test_a_permission_withdrawn_is_refused_when_it_is_renewed(served):
    told(served, "/_fake/sign-in", {"user": USER, "personal": True})
    flow, page = signed_in(served)
    answer = {key: values[0] for key, values in parse_qs(urlsplit(page.headers["location"]).query).items()}
    grant = microsoft.redeem(flow, answer)

    told(served, "/_fake/revoke", {})

    with pytest.raises(mailserver.PasswordRejected):
        microsoft.token(grant.cache, force=True)


def test_graph_gives_the_answer_a_spec_asks_for_as_many_times_as_asked(served):
    told(served, "/_fake/sign-in", {"user": USER, "personal": True})
    flow, page = signed_in(served)
    answer = {key: values[0] for key, values in parse_qs(urlsplit(page.headers["location"]).query).items()}
    grant = microsoft.redeem(flow, answer)

    assert told(served, "/_fake/answer-graph", {"path": "mailFolders/inbox", "status": 401, "times": 2}).status_code == 204

    with graph.Mailbox(USER, grant.signed_in_as, grant.cache, lambda renewed: None) as mailbox:
        with pytest.raises(mailserver.PasswordRejected) as refused:
            mailbox.probe()
        mailbox.probe()
    assert refused.value.message == "Unauthorized"


def test_its_page_of_sign_in_says_so_when_no_spec_chose_who_signs_in(served):
    _flow, page = signed_in(served)

    assert page.status_code == 409


def test_what_it_does_not_serve_is_not_found(served):
    with httpx.Client(base_url=served.base) as client:
        assert client.get("/elsewhere").status_code == 404
