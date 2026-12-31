"""Sending (VERIFACTU-F15, F20, F21, F25), retrying (VERIFACTU-F22) and a record of the queue that the AEAT may already
hold (VERIFACTU-F35). What the AEAT answers is its real answer (``fixtures/``); only the SaaS's gateway transport is
stood in for (``gateway_answers``).
"""

import datetime as dt
import hashlib

import httpx
import pytest
import respx
from django.utils import timezone, translation
from live.context import system_context
from live.errors import Conflict
from live.models import OutboxEvent

from apps.verifactu import gateway, xsd
from apps.verifactu.models.audit import Event
from apps.verifactu.models.chains import SendControl
from apps.verifactu.models.config import Config, OwnCertificate
from apps.verifactu.models.records import GATEWAY_REFUSALS, Record, wait_reason_text
from apps.verifactu.tests.conftest import FIXTURES, HUB_DB, A, aeat_holds, answering, run
from apps.verifactu.tests.write_checks import (
    ISSUER_NIF,
    code_of,
    create,
    open_production,
    outbox,
    own_certificate,
    ticket,
    upload,
)

pytestmark = [HUB_DB, pytest.mark.usefixtures("certificate_key")]


def test_without_a_gateway_nothing_is_sent_and_nothing_is_accepted(
    issuer, settings
):
    settings.VERIFACTU_GATEWAY_URL = ""
    record = Record.objects.get(pk=create(ticket()).record.id)
    assert (
        code_of(lambda: run("verifactu.record.transmit", {"record_id": str(record.id)}))
        == "verifactu.gateway_unavailable"
    )
    result = run("verifactu.contingency.process")
    assert (result.sent, result.reason) == (0, "gateway_unavailable")
    record.refresh_from_db()
    assert (record.status, record.wait_reason, record.csv) == (
        "pending",
        "gateway_unavailable",
        "",
    )


def test_a_record_that_stops_its_chain_is_told_once_not_at_every_pass(
    issuer, gateway_answers
):
    # A record kept without its XML (sealed before the XML was built at sealing), then changed behind our back:
    # its XML is built when it leaves, and the schema refuses it.
    record = Record.objects.get(pk=create(ticket()).record.id)
    Record.objects.filter(pk=record.id).update(
        xml="", tax_breakdown=[{**record.tax_breakdown[0], "regime": "99"}]
    )
    gateway_answers.set(answering())
    for _ in range(3):
        result = run("verifactu.contingency.process")
        assert result.sent == 0
    assert gateway_answers.calls == []
    assert Event.objects.filter(message_key="xml_invalid").count() == 1
    assert Event.objects.filter(message_key="deferred").count() == 1
    record.refresh_from_db()
    assert (record.status, record.wait_reason) == ("pending", "xml_invalid")


def test_a_record_the_schema_refuses_sent_by_hand_says_so_without_the_schemas_words(issuer, gateway_answers, caplog):
    record = Record.objects.get(pk=create(ticket()).record.id)
    Record.objects.filter(pk=record.id).update(xml="", tax_breakdown=[{**record.tax_breakdown[0], "regime": "99"}])
    gateway_answers.set(answering())
    with pytest.raises(Conflict) as refused:
        run("verifactu.record.transmit", {"record_id": str(record.id)})
    assert refused.value.code == "verifactu.invalid_record"
    assert "ClaveRegimen" not in refused.value.message
    # The schema's own words are for whoever fixes it: the server's log keeps them.
    assert "ClaveRegimen" in caplog.text
    assert gateway_answers.calls == []


def test_a_submission_carries_the_chain_in_order_and_takes_the_aeats_acceptance(
    issuer, gateway_answers
):
    gateway_answers.set(answering())
    first = Record.objects.get(pk=create(ticket()).record.id)
    second = Record.objects.get(pk=create(ticket(2000)).record.id)
    result = run("verifactu.contingency.process")
    assert (result.chains, result.sent, result.accepted, result.waiting) == (1, 2, 2, 0)
    [(path, payload)] = gateway_answers.calls
    assert path == gateway.SUBMIT_PATH
    assert (
        payload["hub"],
        payload["nif"],
        payload["environment"],
        payload["route"],
    ) == (A.key, ISSUER_NIF, "testing", "erplora")
    sent = payload["envelope"]
    xsd.validate(sent)
    assert sent.index(first.invoice_number) < sent.index(second.invoice_number)
    # ERPlora presents with its seal for another obligado: it says so; the first send is not late.
    assert (
        "<sum1:Representante><sum1:NombreRazon>ERPLORA CLOUD SL</sum1:NombreRazon><sum1:NIF>B27593136</sum1:NIF></sum1:Representante>"
        in sent
    )
    assert "Incidencia" not in sent
    for record in (first, second):
        record.refresh_from_db()
        assert (record.status, record.csv, record.attempts) == (
            "accepted",
            "A-82F5RTZ2AQ9N59",
            0,
        )
        assert record.envelope_digest == hashlib.sha256(sent.encode()).hexdigest()
        assert record.transmission_id is not None and record.transmitted_at is not None
    assert first.transmission_id == second.transmission_id
    control = SendControl.objects.get()
    assert control.wait_seconds == 60
    assert control.next_send_at > timezone.now() + dt.timedelta(seconds=50)
    assert outbox("verifactu.record.transmitted")[0]["record_ids"] == [
        str(first.id),
        str(second.id),
    ]


def test_the_aeats_waiting_time_is_respected(issuer, gateway_answers):
    gateway_answers.set(answering())
    create(ticket())
    run("verifactu.contingency.process")
    late = Record.objects.get(pk=create(ticket(2000)).record.id)
    assert run("verifactu.contingency.process").sent == 0
    assert (
        code_of(lambda: run("verifactu.record.transmit", {"record_id": str(late.id)}))
        == "verifactu.aeat_wait"
    )
    SendControl.objects.update(next_send_at=timezone.now() - dt.timedelta(seconds=1))
    assert (
        run(
            "verifactu.record.transmit", {"invoice_number": late.invoice_number}
        ).accepted
        == 1
    )
    assert len(gateway_answers.calls) == 2


def test_accepted_with_errors_is_registered_and_keeps_its_code(
    issuer, gateway_answers
):
    gateway_answers.set(answering("alta_2007_aceptado_con_errores_2026-08-02.xml"))
    record = Record.objects.get(pk=create(ticket()).record.id)
    run("verifactu.contingency.process")
    record.refresh_from_db()
    assert (record.status, record.aeat_code, record.csv) == (
        "accepted_with_errors",
        "2007",
        "A-LMD4YBDYE2MVG4",
    )
    [payload] = outbox("verifactu.record.accepted_with_errors")
    assert payload["code"] == "2007" and "total" not in str(payload)


def test_a_duplicate_of_a_record_the_aeat_holds_is_that_record_registered(
    issuer, gateway_answers
):
    gateway_answers.set(answering("alta_3000_duplicado_tras_rechain_2026-08-02.xml"))
    record = Record.objects.get(pk=create(ticket()).record.id)
    run("verifactu.contingency.process")
    record.refresh_from_db()
    assert (record.status, record.aeat_code) == ("accepted_with_errors", "2007")


def test_a_rejection_stays_visible_and_leaves_the_queue(
    issuer, gateway_answers
):
    def rejected(payload):
        reply = answering("alta_2007_aceptado_con_errores_2026-08-02.xml")(payload)
        body = reply.aeat_body.replace(">AceptadoConErrores<", ">Incorrecto<").replace(
            ">2007<", ">1189<"
        )
        return gateway.Reply(kind=gateway.ANSWERED, aeat_status=200, aeat_body=body)

    gateway_answers.set(rejected)
    record = Record.objects.get(pk=create(ticket()).record.id)
    result = run("verifactu.contingency.process")
    record.refresh_from_db()
    assert (result.rejected, record.status, record.aeat_code) == (1, "rejected", "1189")
    assert (
        outbox("verifactu.record.rejected")[0]["invoice_number"]
        == record.invoice_number
    )
    assert Event.objects.filter(kind="failed", record=record).exists()
    assert run("verifactu.contingency.process").sent == 0


def test_a_fault_refuses_the_submission_not_its_records(issuer, gateway_answers):
    # A SOAP fault (here 4104, permanent) refuses the SENDING: the AEAT evaluated no record, so none is
    # «rejected» (that would force corrections of records it never saw); they wait, loudly, with their attempt spent.
    body = FIXTURES.joinpath("play_reviewer_seeded_answer_2026-09-23.xml").read_text()
    gateway_answers.set(
        gateway.Reply(kind=gateway.ANSWERED, aeat_status=500, aeat_body=body)
    )
    record = Record.objects.get(pk=create(ticket()).record.id)
    result = run("verifactu.contingency.process")
    assert (result.sent, result.rejected, result.reason) == (1, 0, "aeat_fault")
    assert "4104" in result.message
    record.refresh_from_db()
    assert (record.status, record.attempts, record.wait_reason, record.aeat_code) == (
        "pending",
        1,
        "aeat_fault",
        "",
    )
    assert record.wait_detail.startswith("4104")
    assert record.next_attempt_at > timezone.now()
    assert Event.objects.filter(severity="critical", message_key="deferred").count() == 1
    assert not OutboxEvent.objects.filter(name="verifactu.record.rejected").exists()


def test_a_gateway_that_cannot_be_reached_leaves_it_waiting_longer_each_time(
    issuer, gateway_answers
):
    gateway_answers.set(
        gateway.Reply(kind=gateway.UNREACHABLE, message="connection refused")
    )
    record = Record.objects.get(pk=create(ticket()).record.id)
    result = run("verifactu.contingency.process")
    # Nothing left: never told as «sent».
    assert (result.chains, result.sent, result.reason) == (0, 0, "unreachable")
    # Said in the reader's words; the technical error stays with the record, for support.
    assert result.message == wait_reason_text("unreachable")
    record.refresh_from_db()
    assert record.wait_detail == "connection refused"
    assert (record.status, record.attempts, record.wait_reason) == (
        "pending",
        1,
        "unreachable",
    )
    assert (
        dt.timedelta(minutes=4)
        < record.next_attempt_at - timezone.now()
        <= dt.timedelta(minutes=5)
    )
    # Not before its time…
    assert run("verifactu.contingency.process").sent == 0
    assert len(gateway_answers.calls) == 1
    # …and then declared as late.
    Record.objects.update(next_attempt_at=timezone.now())
    gateway_answers.set(answering())
    run("verifactu.contingency.process")
    record.refresh_from_db()
    assert (record.status, record.incident) == ("accepted", True)
    assert (
        "<sum1:RemisionVoluntaria><sum1:Incidencia>S</sum1:Incidencia></sum1:RemisionVoluntaria>"
        in gateway_answers.calls[-1][1]["envelope"]
    )


@pytest.mark.parametrize(
    ("seconds_since_sealed", "late"),
    [
        # The AEAT's usual wait between two sendings and the scheduled pass's minute: on time.
        (120, False),
        # Its call may last long enough to reach the AEAT past the 240 s it allows.
        (150, True),
        # The ticket sealed while the Hub was being updated, that the AEAT held with error 2004.
        (252, True),
    ],
)
def test_a_first_sending_that_may_reach_the_aeat_past_its_margin_is_declared_late(
    issuer, gateway_answers, seconds_since_sealed, late
):
    """The ticket's own sending never happened (its server stopped right after the sale) and the scheduled pass sends it
    later, on its first attempt: past the AEAT's margin on FechaHoraHusoGenRegistro, it goes out as late."""
    gateway_answers.set(answering())
    record = Record.objects.get(pk=create(ticket()).record.id)
    sealed = timezone.now() - dt.timedelta(seconds=seconds_since_sealed)
    Record.objects.filter(pk=record.pk).update(generated_on=sealed, created_at=sealed, next_attempt_at=sealed)

    run("verifactu.contingency.process")

    record.refresh_from_db()
    assert (record.status, record.attempts, record.incident) == ("accepted", 0, late)
    [(_, payload)] = gateway_answers.calls
    assert payload["environment"] == "testing"
    header = "<sum1:RemisionVoluntaria><sum1:Incidencia>S</sum1:Incidencia></sum1:RemisionVoluntaria>"
    assert (header in payload["envelope"]) is late


def test_a_sending_is_as_late_as_its_oldest_record(issuer, gateway_answers):
    """The next sale of the chain takes along the ticket whose own sending was lost: the envelope that carries both is
    declared late, however fresh its newest record is."""
    gateway_answers.set(answering())
    lost = create(ticket()).record.id
    sealed = timezone.now() - dt.timedelta(seconds=252)
    Record.objects.filter(pk=lost).update(generated_on=sealed, created_at=sealed, next_attempt_at=sealed)
    create(ticket())

    run("verifactu.contingency.process")

    sent = Record.objects.order_by("sequence").values_list("status", "attempts", "incident")
    assert list(sent) == [("accepted", 0, True), ("accepted", 0, True)]
    [(_, payload)] = gateway_answers.calls
    assert payload["environment"] == "testing"
    assert "<sum1:RemisionVoluntaria><sum1:Incidencia>S</sum1:Incidencia></sum1:RemisionVoluntaria>" in payload["envelope"]


def test_a_request_that_left_without_answer_is_sent_and_goes_again(
    issuer, gateway_answers
):
    gateway_answers.set(gateway.Reply(kind=gateway.UNKNOWN, message="read timeout"))
    record = Record.objects.get(pk=create(ticket()).record.id)
    run("verifactu.contingency.process")
    record.refresh_from_db()
    assert (record.status, record.attempts) == ("sent", 1)
    assert (
        code_of(lambda: run("verifactu.record.correct", {"record_id": str(record.id)}))
        == "verifactu.cannot_correct"
    )


def test_a_refusal_of_the_gateway_says_why(issuer, gateway_answers):
    gateway_answers.set(
        gateway.Reply(
            kind=gateway.REFUSED,
            code="nif_mismatch",
            message="Not the declared NIF.",
        )
    )
    record = Record.objects.get(pk=create(ticket()).record.id)
    result = run("verifactu.record.transmit", {"record_id": str(record.id)})
    assert (result.chains, result.sent, result.reason) == (0, 0, "refused")
    assert str(GATEWAY_REFUSALS["nif_mismatch"]) in result.message
    assert "Not the declared NIF." not in result.message
    record.refresh_from_db()
    assert (record.status, record.wait_reason) == ("pending", "refused")
    assert "Not the declared NIF." in record.wait_detail


# A refusal of the gateway (409/413/422) would be refused again as it is: it waits for a change, never on a timer.


def refuse_once(gateway_answers) -> Record:
    """A record the gateway refused once (it lacks the business's certificate), its backoff long gone."""
    gateway_answers.set(
        gateway.Reply(
            kind=gateway.REFUSED,
            code="no_certificate",
            message="No certificate for this business.",
        )
    )
    record = Record.objects.get(pk=create(ticket()).record.id)
    run("verifactu.contingency.process")
    assert len(gateway_answers.calls) == 1
    Record.objects.update(next_attempt_at=timezone.now() - dt.timedelta(days=1))
    record.refresh_from_db()
    return record


def test_a_refusal_of_the_gateway_is_not_tried_again_by_itself(issuer, gateway_answers):
    record = refuse_once(gateway_answers)
    assert (record.status, record.wait_reason) == ("pending", "refused")
    assert "no_certificate" in record.wait_detail

    out = run("verifactu.contingency.process")

    assert len(gateway_answers.calls) == 1
    assert (out.sent, out.waiting, out.reason) == (0, 1, "refused")
    assert "is not sent again by itself" in out.message
    detail = run("verifactu.record.get", {"record_id": str(record.id)})
    assert detail.next_attempt_at is None
    assert "refused" in {wait.code for wait in detail.waiting}


def test_a_hub_the_saas_does_not_know_waits_for_a_change_and_says_so(issuer, settings):
    # The gateway's 404 ``hub_unknown`` goes through the real client, not a fake reply.
    settings.VERIFACTU_GATEWAY_URL = "http://saas.internal:8001"
    settings.INTERNAL_SHARED_SECRET = "test-internal-secret"
    with respx.mock:
        door = respx.post("http://saas.internal:8001/internal/verifactu/submit").mock(
            return_value=httpx.Response(
                404, json={"error": {"code": "hub_unknown", "message": "No such hub."}}
            )
        )
        record = Record.objects.get(pk=create(ticket()).record.id)
        run("verifactu.contingency.process")
        Record.objects.update(next_attempt_at=timezone.now() - dt.timedelta(days=1))
        out = run("verifactu.contingency.process")

    assert door.call_count == 1
    assert (out.sent, out.waiting, out.reason) == (0, 1, "refused")
    record.refresh_from_db()
    assert (record.status, record.wait_reason) == ("pending", "refused")
    assert record.wait_detail.startswith("hub_unknown")
    detail = run("verifactu.record.get", {"record_id": str(record.id)})
    assert detail.next_attempt_at is None
    (refused,) = [wait for wait in detail.waiting if wait.code == "refused"]
    assert "ERPlora does not recognise this business" in refused.message
    with translation.override("es"):
        detail = run("verifactu.record.get", {"record_id": str(record.id)})
    (refused,) = [wait for wait in detail.waiting if wait.code == "refused"]
    assert "ERPlora no reconoce este negocio" in refused.message


def test_a_representation_the_saas_has_not_approved_says_so_in_the_language_of_the_user(
    issuer, gateway_answers
):
    gateway_answers.set(
        gateway.Reply(
            kind=gateway.REFUSED,
            code="representation_not_approved",
            message="The representation grant is not approved.",
        )
    )
    record = Record.objects.get(pk=create(ticket()).record.id)
    run("verifactu.contingency.process")
    with translation.override("es"):
        detail = run("verifactu.record.get", {"record_id": str(record.id)})
    (refused,) = [wait for wait in detail.waiting if wait.code == "refused"]
    assert "falta que ERPlora apruebe tu autorización firmada" in refused.message
    assert "The representation grant" not in refused.message


@pytest.mark.parametrize("change", ["certificate_removed", "certificate", "account"])
def test_a_change_of_the_configuration_puts_a_refused_record_back_in_the_queue(
    issuer, storage, gateway_answers, change
):
    upload()
    record = refuse_once(gateway_answers)
    if change == "certificate_removed":
        run("verifactu.certificate.remove")
    elif change == "certificate":
        upload()
    else:
        run("verifactu.config.sync", {"version": 1, "hub_status": "active"}, system_context(A))
    gateway_answers.set(answering())

    run("verifactu.contingency.process")

    assert len(gateway_answers.calls) == 2
    record.refresh_from_db()
    assert record.status == "accepted"


def test_a_record_sealed_behind_a_refused_one_waits_for_the_same_reason(
    issuer, storage, gateway_answers
):
    upload()
    first = refuse_once(gateway_answers)
    second = Record.objects.get(pk=create(ticket(2000)).record.id)

    run("verifactu.contingency.process")
    run("verifactu.contingency.process")

    assert len(gateway_answers.calls) == 1
    second.refresh_from_db()
    assert (second.wait_reason, second.wait_detail) == ("refused", first.wait_detail)
    detail = run("verifactu.record.get", {"record_id": str(second.id)})
    assert "refused" in {wait.code for wait in detail.waiting}
    row = {
        row.id: row for row in run("verifactu.contingency.list").rows
    }[second.id]
    assert str(GATEWAY_REFUSALS["no_certificate"]) in row.last_error
    # Told once, not at every pass.
    told = Event.objects.filter(kind=Event.Kind.DEFERRED, params__reason="refused")
    assert told.count() == 2

    upload()
    gateway_answers.set(answering())
    run("verifactu.contingency.process")

    assert len(gateway_answers.calls) == 2
    assert set(
        Record.objects.filter(pk__in=[first.id, second.id]).values_list("status", flat=True)
    ) == {"accepted"}


def test_the_queue_promises_no_next_attempt_to_a_refused_record(issuer, gateway_answers):
    record = refuse_once(gateway_answers)
    (row,) = run("verifactu.contingency.list").rows
    assert row.id == record.id
    assert row.next_attempt_at is None


def test_an_old_photo_of_the_account_changes_nothing_and_does_not_send_it(
    issuer, gateway_answers
):
    run("verifactu.config.sync", {"version": 5}, system_context(A))
    refuse_once(gateway_answers)
    run("verifactu.config.sync", {"version": 4, "hub_status": "active"}, system_context(A))

    run("verifactu.contingency.process")

    assert len(gateway_answers.calls) == 1


@pytest.mark.parametrize("by_hand", ["verifactu.record.transmit", "verifactu.contingency.retry"])
def test_sending_it_again_by_hand_presents_a_refused_record(issuer, gateway_answers, by_hand):
    # «Resend to the AEAT» of the admin and «Send now» are verifactu.record.transmit; «Retry» puts it out with the
    # next pass.
    record = refuse_once(gateway_answers)
    gateway_answers.set(answering())

    run(by_hand, {"record_id": str(record.id)})
    run("verifactu.contingency.process")

    assert len(gateway_answers.calls) == 2
    record.refresh_from_db()
    assert record.status == "accepted"


def test_a_record_the_answer_does_not_name_stays_sent(
    issuer, gateway_answers
):
    gateway_answers.set(
        lambda payload: gateway.Reply(
            kind=gateway.ANSWERED,
            aeat_status=200,
            aeat_body=answering()({"envelope": ""}).aeat_body,
        )
    )
    record = Record.objects.get(pk=create(ticket()).record.id)
    run("verifactu.contingency.process")
    record.refresh_from_db()
    assert record.status == "sent"


def test_an_unreadable_answer_is_to_retry(issuer, gateway_answers):
    gateway_answers.set(
        gateway.Reply(
            kind=gateway.ANSWERED, aeat_status=503, aeat_body="<html>maintenance</html>"
        )
    )
    record = Record.objects.get(pk=create(ticket()).record.id)
    run("verifactu.contingency.process")
    record.refresh_from_db()
    assert (record.status, record.attempts, record.wait_reason) == (
        "pending",
        1,
        "unreachable",
    )


def test_live_on_the_own_route_without_a_certificate_it_cannot_send(
    issuer, gateway_answers, settings
):
    open_production(settings)
    own_certificate()
    Config.objects.create(environment="production", route="own")
    record = Record.objects.get(pk=create(ticket()).record.id)
    OwnCertificate.objects.all().delete()
    assert run("verifactu.contingency.process").reason == "own_certificate_missing"
    record.refresh_from_db()
    assert record.wait_reason == "own_certificate_missing"
    assert gateway_answers.calls == []


def test_in_production_erplora_sends_only_with_the_approved_authorisation(
    issuer, gateway_answers, settings
):
    open_production(settings)
    # Sealed while it was approved, revoked behind its back: the gateway could not present it, so it waits.
    Config.objects.create(environment="production", representation_status="approved")
    create(ticket())
    Config.objects.update(representation_status="revoked")
    assert run("verifactu.contingency.process").reason == "representation_not_approved"
    assert gateway_answers.calls == []


def test_a_record_already_in_the_aeat_is_not_sent_again(
    issuer, gateway_answers
):
    gateway_answers.set(answering())
    record = Record.objects.get(pk=create(ticket()).record.id)
    run("verifactu.contingency.process")
    assert (
        code_of(lambda: run("verifactu.record.transmit", {"record_id": str(record.id)}))
        == "verifactu.not_in_queue"
    )


def test_the_scheduled_pass_records_nothing_when_there_is_nothing_to_do(
    issuer, gateway_answers
):
    run("verifactu.contingency.process", {}, system_context(A))
    assert not Event.objects.filter(kind="queue_processed").exists()
    assert outbox("verifactu.contingency.processed") == []


# Retrying (VERIFACTU-F22)


def test_retry_puts_the_record_and_its_earlier_ones_out_with_the_next_pass(
    issuer, gateway_answers
):
    gateway_answers.set(gateway.Reply(kind=gateway.UNREACHABLE, message="down"))
    first = Record.objects.get(pk=create(ticket()).record.id)
    run("verifactu.contingency.process")
    second = Record.objects.get(pk=create(ticket(2000)).record.id)
    run("verifactu.contingency.retry", {"record_id": str(second.id)})
    first.refresh_from_db()
    assert first.next_attempt_at <= timezone.now()
    assert first.attempts == 1  # kept
    assert outbox("verifactu.contingency.retried") == [{"record_id": str(second.id)}]


def test_retry_refuses_what_is_not_in_the_queue(issuer):
    record = Record.objects.get(pk=create(ticket()).record.id)
    Record.objects.filter(pk=record.id).update(status="accepted")
    assert (
        code_of(
            lambda: run("verifactu.contingency.retry", {"record_id": str(record.id)})
        )
        == "verifactu.not_in_queue"
    )


# A record of the queue that the AEAT may already hold (VERIFACTU-F35)


def left_without_answer(gateway_answers) -> Record:
    """A ticket whose submission left and got no answer: «sent», in the queue."""
    gateway_answers.set(gateway.Reply(kind=gateway.UNKNOWN, message="read timeout"))
    record = Record.objects.get(pk=create(ticket()).record.id)
    run("verifactu.contingency.process")
    record.refresh_from_db()
    assert record.status == "sent"
    return record


def test_a_record_the_aeat_already_holds_leaves_the_queue_as_registered(
    issuer, gateway_answers
):
    record = left_without_answer(gateway_answers)
    gateway_answers.set(aeat_holds(record))
    result = run("verifactu.record.reconcile", {"record_id": str(record.id)})
    assert result.held is True
    assert (result.record.id, result.record.status) == (record.id, "accepted")
    record.refresh_from_db()
    assert (record.status, record.wait_reason, record.wait_detail) == ("accepted", "", "")
    assert record.attempts == 1  # the failed attempt is kept
    path, payload = gateway_answers.calls[-1]
    assert path == gateway.QUERY_PATH
    assert (
        f"<sum1:Ejercicio>{record.issue_date:%Y}</sum1:Ejercicio>"
        f"<sum1:Periodo>{record.issue_date:%m}</sum1:Periodo>"
    ) in payload["envelope"]
    assert payload["nif"] == ISSUER_NIF
    event = Event.objects.get(message_key="record_reconciled")
    assert (event.kind, event.record_id, event.actor) == ("accepted", record.id, "tester")
    assert event.message() == (
        f"Invoice {record.invoice_number} was already in the AEAT (Accepted): out of the queue."
    )
    assert outbox("verifactu.record.reconciled") == [
        {
            "record_id": str(record.id),
            "invoice_number": record.invoice_number,
            "status": "accepted",
            "environment": "testing",
        }
    ]


def test_a_record_the_aeat_holds_with_errors_is_accepted_with_errors(
    issuer, gateway_answers
):
    record = left_without_answer(gateway_answers)
    gateway_answers.set(aeat_holds(record, state="AceptadoConErrores"))
    result = run("verifactu.record.reconcile", {"invoice_number": record.invoice_number})
    assert (result.held, result.record.status) == (True, "accepted_with_errors")
    assert Event.objects.get(message_key="record_reconciled").kind == "accepted_with_errors"


def test_a_record_the_aeat_does_not_hold_stays_in_the_queue_untouched(
    issuer, gateway_answers
):
    record = left_without_answer(gateway_answers)
    before = Record.objects.values().get(pk=record.pk)
    gateway_answers.set(aeat_holds())  # the AEAT holds other records, not this one
    result = run("verifactu.record.reconcile", {"record_id": str(record.id)})
    assert (result.held, result.record.status) == (False, "sent")
    after = Record.objects.values().get(pk=record.pk)
    assert {k: v for k, v in after.items() if k != "updated_at"} == {
        k: v for k, v in before.items() if k != "updated_at"
    }
    assert outbox("verifactu.record.reconciled") == []
    assert not Event.objects.filter(message_key="record_reconciled").exists()


def test_only_a_record_of_the_queue_is_reconciled(issuer, gateway_answers):
    gateway_answers.set(answering())
    record = Record.objects.get(pk=create(ticket()).record.id)
    run("verifactu.record.transmit", {"record_id": str(record.id)})
    calls = len(gateway_answers.calls)
    assert (
        code_of(lambda: run("verifactu.record.reconcile", {"record_id": str(record.id)}))
        == "verifactu.not_in_queue"
    )
    assert len(gateway_answers.calls) == calls


def test_without_a_gateway_a_record_is_not_reconciled(issuer, settings):
    settings.VERIFACTU_GATEWAY_URL = ""
    record = Record.objects.get(pk=create(ticket()).record.id)
    assert (
        code_of(lambda: run("verifactu.record.reconcile", {"record_id": str(record.id)}))
        == "verifactu.gateway_unavailable"
    )
