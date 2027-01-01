"""The business goes on while erplora.com takes the signed authorisation (VERIFACTU-F05, F06).

erplora.com tells the Hub the business's new state (``PUT /internal/hubs/{id}/state``) before it answers the upload that
changed it. On the Free plan one transaction runs at a time, so an upload that waited with its own open refused that
state with a 503 ``base.hub_busy``.

Everything here is real but erplora.com, a stand-in on this machine (:class:`Erplora`): the commits, the plan's limit and
the calls both ways. Nothing can reach the real one, and that is measured: every call is read with ``lsof`` while it is
in flight and fails the test if this process is connected to anything off this machine.
"""

import base64
import datetime as dt
import json

import pytest
from django.test import Client

from apps.verifactu.models.config import Config
from apps.verifactu.services import authorisation
from apps.verifactu.tests.conftest import HUB_DB_COMMITTED, A, run
from apps.verifactu.tests.this_machine import Handler, assert_only_this_machine, peers_of_this_process, serve
from base.auth import SIGNATURE_HEADER, TIMESTAMP_HEADER, sign
from base.tenancy import limits
from base.tenancy.connections import close_this_threads_connections
from base.tenancy.context import use_hub

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("committed_factory_data")]

SECRET = "test-internal-secret"
SENT_AT = dt.datetime(2026, 10, 15, 10, 0, tzinfo=dt.UTC)
SIGNED = base64.b64encode(b"%PDF-1.7 signed").decode()
AUTHORISATION = {
    "signer_tax_id": "12345678Z",
    "signer_name": "Ana Pérez",
    "signer_document_type": "dni",
    "signed_model_base64": SIGNED,
    "id_copy_base64": SIGNED,
    "representation_proof_base64": SIGNED,
}


def minutes_later(minutes: int) -> str:
    return (SENT_AT + dt.timedelta(minutes=minutes)).isoformat()


class Erplora:
    """erplora.com on this machine: ``meanwhile`` holds what happens before it answers each call, in order."""

    def __init__(self, hub) -> None:
        self.hub = hub
        self.meanwhile: list = []
        self.told: list[tuple[int, dict]] = []
        self.measured: list[list[str]] = []
        self.received = 0
        stand_in = self

        class Answers(Handler):
            def do_POST(self):
                self.rfile.read(int(self.headers["Content-Length"]))
                stand_in.received += 1
                number = stand_in.received
                stand_in.happens()
                answer = {"status": "submitted", "version": number, "submitted_at": minutes_later(number)}
                self.answer(201, "application/json", json.dumps(answer).encode())

            def do_GET(self):
                stand_in.happens()
                self.answer(200, "application/pdf", b"%PDF-1.4 Anexo I")

        self.server = serve(Answers)

    def happens(self) -> None:
        self.measured.append(peers_of_this_process())
        try:
            if self.meanwhile:
                self.meanwhile.pop(0)()
        finally:
            close_this_threads_connections()

    def tells(self, version: int, status: str, at: str, reason: str = "") -> None:
        """The business's state, as erplora.com hands it over."""
        representation = {"status": status, "updated_at": at, "reason": reason}
        photo = {"hub_id": str(self.hub.id), "slug": A.key, "version": version, "status": "active"}
        raw = json.dumps({**photo, "verifactu": {"representation": representation}}).encode()
        timestamp = str(int(dt.datetime.now(dt.UTC).timestamp()))
        headers = {TIMESTAMP_HEADER: timestamp, SIGNATURE_HEADER: sign(SECRET, timestamp, raw), "Host": "hubs.localhost"}
        answer = Client().put(
            f"/internal/hubs/{self.hub.id}/state", raw, content_type="application/json", headers=headers
        )
        self.told.append((answer.status_code, answer.json()))


@pytest.fixture
def erplora(hub_a, issuer, settings, monkeypatch):
    """erplora.com, knowing the business, which is on the Free plan."""
    settings.INTERNAL_SHARED_SECRET = SECRET
    monkeypatch.setattr(limits, "_limiters", {})
    monkeypatch.setattr(limits, "SLOT_WAIT_SECONDS", 0.5)
    stand_in = Erplora(hub_a)
    settings.SAAS_INTERNAL_URL = f"http://127.0.0.1:{stand_in.server.server_port}"
    Config.objects.update_or_create(singleton=True, defaults={"hub_id": hub_a.id})
    yield stand_in
    stand_in.server.shutdown()
    stand_in.server.server_close()
    assert_only_this_machine(stand_in.measured, stand_in.server.server_port)


def submit():
    return run("verifactu.representation.submit", AUTHORISATION)


def grant():
    return run("verifactu.config.get").representation


def test_on_the_free_plan_the_new_state_enters_while_erplora_answers(erplora):
    erplora.meanwhile = [lambda: erplora.tells(5, "submitted", minutes_later(1))]

    out = submit()

    assert erplora.told == [(200, {"applied": True, "version": 5})]
    assert (out.representation.status, out.representation.submission.version) == ("submitted", 1)


def test_on_the_free_plan_the_state_enters_while_erplora_prepares_the_model(erplora):
    erplora.meanwhile = [lambda: erplora.tells(5, "approved", minutes_later(0))]

    assert run("verifactu.representation.model").content_type == "application/pdf"

    assert erplora.told == [(200, {"applied": True, "version": 5})]


def test_what_erplora_decided_before_the_upload_is_kept_stays(erplora):
    def reviewed_at_once():
        erplora.tells(5, "submitted", minutes_later(1))
        erplora.tells(6, "returned", minutes_later(2), "Unsigned page 2")

    erplora.meanwhile = [reviewed_at_once]

    out = submit()

    assert [status for status, _ in erplora.told] == [200, 200]
    assert (out.representation.status, out.representation.reason) == ("returned", "Unsigned page 2")
    assert out.representation.updated_at.isoformat() == minutes_later(2)
    assert out.representation.submission.version == 1


def test_one_upload_is_one_step_of_the_history_though_erplora_told_it_first(erplora):
    erplora.meanwhile = [lambda: erplora.tells(5, "submitted", minutes_later(1))]

    submit()

    assert [(step.status, step.version) for step in grant().history] == [("submitted", 1)]


def test_of_two_uploads_at_once_the_last_one_erplora_took_is_the_one_shown(erplora):
    # The second one is sent, answered and kept while the first one still waits for its answer.
    def another_one():
        with use_hub(erplora.hub):
            submit()

    erplora.meanwhile = [another_one]

    submit()

    now = grant()
    assert erplora.received == 2
    assert (now.status, now.submission.version, now.updated_at.isoformat()) == ("submitted", 2, minutes_later(2))


def test_an_upload_erplora_took_and_the_hub_could_not_keep_is_under_review(erplora, monkeypatch):
    def fails(*args, **kwargs):
        raise RuntimeError("the Hub stops here")

    erplora.meanwhile = [lambda: erplora.tells(5, "submitted", minutes_later(1))]
    monkeypatch.setattr(authorisation, "_changed", fails)

    with pytest.raises(RuntimeError):
        submit()

    assert grant().status == "submitted"
