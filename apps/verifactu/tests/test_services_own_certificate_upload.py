"""The own certificate, uploaded and removed in the Hub (VERIFACTU-F02, F03), and handed to the gateway on the own
route.
"""

import datetime as dt

import pytest
from django.utils import timezone
from live.errors import Conflict, PermissionDenied

from apps.verifactu import certificates, gateway, queries
from apps.verifactu.models.audit import Event
from apps.verifactu.models.config import OwnCertificate
from apps.verifactu.models.records import Record
from apps.verifactu.tests.conftest import HUB_DB, A, answering, b64, ctx_for, make_p12, run
from apps.verifactu.tests.write_checks import ISSUER_NIF, code_of, create, outbox, query_reply, ticket, upload

pytestmark = [HUB_DB, pytest.mark.usefixtures("certificate_key")]


def test_upload_stores_the_certificate_sealed_and_reports_its_holder(issuer, storage):
    p12 = make_p12()
    out = upload(p12)
    assert (
        out.own_certificate.loaded,
        out.own_certificate.holder,
        out.own_certificate.holder_tax_id,
        out.own_certificate.kind,
    ) == (True, "ACME SL", ISSUER_NIF, "representative")
    row = OwnCertificate.objects.get()
    assert bytes(row.sealed_blob) != p12 and b"secret" not in bytes(row.sealed_blob)
    assert certificates.open(row.sealed_blob) == (p12, "secret")
    assert row.uploaded_by == "tester"
    assert Event.objects.filter(message_key="certificate_uploaded").exists()
    assert outbox("verifactu.config.changed")
    assert "secret" not in out.model_dump_json()


def test_uploading_again_replaces_the_certificate(issuer, storage):
    upload(make_p12(days=30))
    upload(make_p12(days=700))
    assert OwnCertificate.objects.count() == 1
    assert OwnCertificate.objects.get().expires_at > timezone.now() + dt.timedelta(
        days=600
    )


def test_upload_refuses_a_holder_that_is_not_the_issuer(issuer, storage):
    with pytest.raises(Conflict) as refused:
        upload(make_p12(org_id="VATES-B99999999"))
    assert refused.value.code == "verifactu.certificate_holder_mismatch"
    assert "B99999999" in str(refused.value) and ISSUER_NIF in str(refused.value)
    assert not OwnCertificate.objects.exists()


def test_upload_needs_the_issuer_first(db, storage):
    assert code_of(lambda: upload()) == "verifactu.issuer_missing"


def test_upload_without_storage_key_is_refused_visibly(issuer, settings):
    settings.FISCAL_CERTIFICATE_KEY = ""
    assert code_of(lambda: upload()) == "verifactu.certificate_storage_unavailable"
    assert not OwnCertificate.objects.exists()


@pytest.mark.parametrize(
    ("p12", "password"),
    [
        (make_p12(), "wrong"),
        (make_p12(client_auth=False), "secret"),
        (make_p12(days=-1), "secret"),
        (b"not a certificate", "secret"),
    ],
    ids=["wrong password", "no client authentication", "expired", "not a p12"],
)
def test_upload_refuses_what_cannot_present(issuer, storage, p12, password):
    with pytest.raises(Conflict) as refused:
        upload(p12, password)
    assert refused.value.code == "verifactu.certificate_invalid"
    assert password not in str(refused.value) or password == "secret"
    assert not OwnCertificate.objects.exists()


def test_upload_refuses_what_is_not_base64(issuer, storage):
    refused = code_of(
        lambda: run(
            "verifactu.certificate.upload",
            {"p12_base64": "%%% not base64 %%%", "password": "secret"},
        )
    )
    assert refused == "verifactu.certificate_invalid"


def test_only_who_configures_uploads_and_removes(issuer, storage):
    manager = ctx_for("hub_manager")
    with pytest.raises(PermissionDenied):
        upload(ctx=manager)
    with pytest.raises(PermissionDenied):
        run("verifactu.certificate.remove", {}, manager)


def test_remove_in_testing_leaves_the_seal_to_file(
    issuer, storage, gateway_answers
):
    upload()
    out = run("verifactu.certificate.remove")
    assert (out.own_certificate.loaded, out.route) == (False, "erplora")
    assert not OwnCertificate.objects.exists()
    assert queries.route.route_problem(queries.route.config_row(), "testing", A) == ""
    assert Event.objects.filter(message_key="certificate_removed").exists()
    gateway_answers.set(answering())
    create(ticket())
    assert run("verifactu.contingency.process").sent == 1
    assert gateway_answers.calls[-1][1]["route"] == "erplora"


def test_removing_without_a_certificate_changes_nothing(issuer):
    assert run("verifactu.certificate.remove").own_certificate.loaded is False
    assert not Event.objects.filter(message_key="certificate_removed").exists()


def test_sending_by_own_route_hands_the_certificate_to_the_gateway(
    issuer, storage, gateway_answers
):
    p12 = make_p12()
    upload(p12)
    gateway_answers.set(answering())
    record = Record.objects.get(pk=create(ticket()).record.id)
    run("verifactu.contingency.process")
    path, sent = gateway_answers.calls[-1]
    assert path == gateway.SUBMIT_PATH
    assert sent["route"] == "own"
    assert sent["certificate"] == {"p12_base64": b64(p12), "password": "secret"}
    record.refresh_from_db()
    assert record.status == "accepted"


def test_an_unreadable_certificate_keeps_the_record_waiting(
    issuer, storage, gateway_answers
):
    upload()
    record = Record.objects.get(pk=create(ticket()).record.id)
    storage.FISCAL_CERTIFICATE_KEY = certificates.generate_key()  # rotated
    out = run("verifactu.contingency.process")
    assert (out.sent, out.reason) == (0, "own_certificate_unreadable")
    record.refresh_from_db()
    assert (record.status, record.wait_reason) == ("pending", "own_certificate_unreadable")
    assert gateway_answers.calls == []
    detail = run("verifactu.record.get", {"record_id": str(record.id)})
    assert "own_certificate_unreadable" in {wait.code for wait in detail.waiting}
    assert (
        code_of(lambda: run("verifactu.record.transmit", {"record_id": str(record.id)}))
        == "verifactu.own_certificate_unreadable"
    )


def test_the_probe_and_the_query_carry_the_certificate_on_the_own_route(
    issuer, storage, gateway_answers
):
    p12 = make_p12()
    upload(p12)
    material = {"p12_base64": b64(p12), "password": "secret"}
    gateway_answers.set(gateway.Reply(kind=gateway.ANSWERED, ready=True, message="Ready."))
    assert run("verifactu.diagnostic.run").gateway_ready is True
    assert gateway_answers.calls[-1][0] == gateway.PROBE_PATH
    assert gateway_answers.calls[-1][1]["certificate"] == material
    gateway_answers.set(query_reply())
    run("verifactu.aeat.query", {"year": 2026, "month": 8})
    assert gateway_answers.calls[-1][0] == gateway.QUERY_PATH
    assert gateway_answers.calls[-1][1]["certificate"] == material


def test_the_connection_test_says_an_unreadable_certificate_and_asks_nothing(
    issuer, storage, gateway_answers
):
    upload()
    storage.FISCAL_CERTIFICATE_KEY = ""
    result = run("verifactu.diagnostic.run")
    assert result.can_send is False
    assert "own_certificate_unreadable" in {reason.code for reason in result.reasons}
    assert gateway_answers.calls == []
    assert (
        code_of(lambda: run("verifactu.aeat.query", {"year": 2026, "month": 8}))
        == "verifactu.own_certificate_unreadable"
    )
