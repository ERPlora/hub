"""The connection test and the test invoice (VERIFACTU-F10, F11)."""

import pytest
from django.utils import translation

from apps.invoice.models import Invoice
from apps.verifactu import gateway
from apps.verifactu.models.audit import Event
from apps.verifactu.models.config import Config
from apps.verifactu.models.records import Record
from apps.verifactu.tests.conftest import HUB_DB, run
from apps.verifactu.tests.write_checks import code_of

pytestmark = [HUB_DB, pytest.mark.usefixtures("certificate_key")]


def test_the_connection_test_says_what_is_missing_and_presents_nothing(
    issuer, settings
):
    settings.VERIFACTU_GATEWAY_URL = ""
    result = run("verifactu.diagnostic.run")
    assert (result.can_send, result.gateway_configured, result.issuer_ready) == (
        False,
        False,
        True,
    )
    assert "producer_ready" not in type(result).model_fields
    assert {reason.code for reason in result.reasons} == {"gateway_unavailable"}
    assert run("verifactu.diagnostic.last").result.ran_at == result.ran_at
    assert not Record.objects.exists()


def test_the_connection_test_asks_the_gateways_probe(issuer, gateway_answers):
    gateway_answers.set(
        gateway.Reply(kind=gateway.ANSWERED, ready=True, message="Ready.")
    )
    result = run("verifactu.diagnostic.run")
    assert (result.can_send, result.gateway_ready, result.gateway_detail) == (
        True,
        True,
        "Ready.",
    )
    assert gateway_answers.calls[-1][0] == gateway.PROBE_PATH


def test_the_connection_test_names_a_hub_the_saas_does_not_know(issuer, gateway_answers):
    gateway_answers.set(
        gateway.Reply(kind=gateway.REFUSED, code="hub_unknown", message="No such hub.")
    )
    result = run("verifactu.diagnostic.run")
    (refused,) = [reason for reason in result.reasons if reason.code == "refused"]
    assert "ERPlora does not recognise this business" in refused.message
    with translation.override("es"):
        (refused,) = [
            reason
            for reason in run("verifactu.diagnostic.last").result.reasons
            if reason.code == "refused"
        ]
    assert "ERPlora no reconoce este negocio" in refused.message


def test_the_test_invoice_is_a_real_ticket_and_its_record(issuer):
    result = run("verifactu.test_invoice.create")
    invoice = Invoice.objects.get(pk=result.invoice_id)
    assert (invoice.invoice_type, invoice.series_code, invoice.total_amount) == (
        "F2",
        "TICKET",
        121,
    )
    assert result.record.invoice_number == invoice.number
    assert Record.objects.get().invoice_id == invoice.id


def test_the_test_invoice_is_only_for_the_test_environment(issuer):
    Config.objects.update_or_create(singleton=True, defaults={"environment": "production"})
    assert (
        code_of(lambda: run("verifactu.test_invoice.create"))
        == "verifactu.testing_only"
    )


def test_the_connection_test_says_why_the_gateway_is_not_ready_in_the_readers_words(issuer, gateway_answers):
    english = "ERPlora has no usable seal to present with."
    gateway_answers.set(gateway.Reply(kind=gateway.ANSWERED, ready=False, message=english))
    with translation.override("es"):
        result = run("verifactu.diagnostic.run")
        (refused,) = [reason for reason in result.reasons if reason.code == "refused"]
        event = Event.objects.get(kind=Event.Kind.CONNECTION_TEST)
        told = event.message()
    assert english not in refused.message
    assert english not in told
    assert refused.message in told


def test_a_gateway_the_connection_test_cannot_reach_is_told_as_unreachable(issuer, gateway_answers):
    error = "The gateway could not be reached: [Errno 61] Connection refused."
    gateway_answers.set(gateway.Reply(kind=gateway.UNREACHABLE, message=error))
    result = run("verifactu.diagnostic.run")
    assert [reason.code for reason in result.reasons] == ["unreachable"]
    assert "Errno" not in result.reasons[0].message
    assert "Errno" not in Event.objects.get(kind=Event.Kind.CONNECTION_TEST).message()
