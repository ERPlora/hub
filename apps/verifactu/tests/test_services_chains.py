"""The chain (VERIFACTU-F26–F29): validated, anchored by hand and recovered from the records the AEAT holds, as its real
answers (``fixtures/``) give them.
"""

import datetime as dt
import re

import pytest
from live.errors import PermissionDenied

from apps.verifactu import gateway
from apps.verifactu.models.aeat_records import AeatRecord
from apps.verifactu.models.audit import Event
from apps.verifactu.models.chains import Chain
from apps.verifactu.models.records import Record
from apps.verifactu.tests.conftest import FIXTURES, HUB_DB, ctx_for, paged, run
from apps.verifactu.tests.write_checks import ISSUER_NIF, code_of, create, query_reply, ticket

pytestmark = [HUB_DB, pytest.mark.usefixtures("certificate_key")]


def test_an_intact_chain_validates(issuer):
    for price in (1000, 2000, 3000):
        create(ticket(price))
    result = run("verifactu.chain.validate")
    assert (
        result.valid,
        result.total,
        result.first_invalid_sequence,
        result.issuer_nif,
    ) == (True, 3, None, ISSUER_NIF)
    head = Chain.objects.get()
    assert (head.validation_valid, head.validation_total) == (True, 3)
    assert Event.objects.filter(kind="chain_valid").exists()


def test_a_tampered_record_breaks_the_chain_where_it_was_tampered(issuer):
    for price in (1000, 2000, 3000):
        create(ticket(price))
    Record.objects.filter(sequence=2).update(total_amount=99999)
    result = run("verifactu.chain.validate", {"issuer_nif": ISSUER_NIF})
    assert (result.valid, result.first_invalid_sequence) == (False, 2)
    event = Event.objects.get(kind="chain_broken")
    assert event.severity == "critical"


def test_validating_an_issuer_without_records_says_so(issuer):
    assert code_of(lambda: run("verifactu.chain.validate")) == "verifactu.no_records"


def test_a_manual_anchor_continues_the_chain_of_another_application(issuer):
    result = run(
        "verifactu.chain.recover_manual",
        {
            "fingerprint": "ab" * 32,
            "invoice_number": "OLD-2026-99",
            "issue_date": "2026-10-01",
        },
    )
    assert (result.fingerprint, result.invoice_number, result.found) == (
        "AB" * 32,
        "OLD-2026-99",
        0,
    )
    record = Record.objects.get(pk=create(ticket()).record.id)
    assert (
        record.previous_fingerprint,
        record.previous_number,
        record.previous_issue_date,
    ) == (
        "AB" * 32,
        "OLD-2026-99",
        dt.date(2026, 10, 1),
    )
    assert record.previous_record is None
    assert "<sum1:RegistroAnterior>" in record.xml
    # After an anchor the chain still validates: the anchor is where it starts.
    assert run("verifactu.chain.validate").valid is True


def test_the_chain_is_not_anchored_while_records_wait_to_go_out(issuer):
    create(ticket())
    assert (
        code_of(
            lambda: run(
                "verifactu.chain.recover_manual",
                {
                    "fingerprint": "A" * 64,
                    "invoice_number": "X",
                    "issue_date": "2026-10-01",
                },
            )
        )
        == "verifactu.pending_in_chain"
    )


def test_only_the_owner_recovers_the_chain(issuer):
    with pytest.raises(PermissionDenied):
        run(
            "verifactu.chain.recover_manual",
            {
                "fingerprint": "A" * 64,
                "invoice_number": "X",
                "issue_date": "2026-10-01",
            },
            ctx_for("hub_manager"),
        )


def test_the_aeats_records_are_queried_and_replace_the_last_photo(
    issuer, gateway_answers
):
    AeatRecord.objects.create(
        issuer_nif="B27593136", environment="testing", invoice_number="STALE"
    )
    gateway_answers.set(query_reply())
    result = run(
        "verifactu.aeat.query", {"issuer_nif": "B27593136", "year": 2026, "month": 8}
    )
    assert result.count == 4
    assert not AeatRecord.objects.filter(invoice_number="STALE").exists()
    assert AeatRecord.objects.count() == 4
    path, payload = gateway_answers.calls[-1]
    assert path == gateway.QUERY_PATH
    assert (
        "<sum1:Ejercicio>2026</sum1:Ejercicio><sum1:Periodo>08</sum1:Periodo>"
        in payload["envelope"]
    )
    assert (
        "<sum1:IndicadorRepresentante>S</sum1:IndicadorRepresentante>"
        not in payload["envelope"]
    )  # its own NIF


def test_the_aeats_records_are_queried_page_by_page_to_the_last(
    issuer, gateway_answers
):
    # The AEAT's web service description, section 6.4.3: at most 10,000 per answer; the next query names the last record
    # of the previous one.
    first = FIXTURES.joinpath("consulta_preproduccion_2026-08-01.xml").read_text()
    second = FIXTURES.joinpath("rotation_consult_2026-09-22.xml").read_text()

    def reply(payload):
        more = "ClavePaginacion" not in payload["envelope"]
        body = paged(first, ("B27593136", "PRU-20260801-0001", "01-08-2026")) if more else second
        return gateway.Reply(kind=gateway.ANSWERED, aeat_status=200, aeat_body=body)

    gateway_answers.set(reply)
    result = run("verifactu.aeat.query", {"issuer_nif": "B27593136", "year": 2026, "month": 8})
    assert result.count == 4 + 44
    assert AeatRecord.objects.count() == 48
    assert len(gateway_answers.calls) == 2
    assert (
        "<con:ClavePaginacion><sum1:IDEmisorFactura>B27593136</sum1:IDEmisorFactura>"
        "<sum1:NumSerieFactura>PRU-20260801-0001</sum1:NumSerieFactura>"
        "<sum1:FechaExpedicionFactura>01-08-2026</sum1:FechaExpedicionFactura></con:ClavePaginacion>"
    ) in gateway_answers.calls[1][1]["envelope"]


def test_an_answer_that_keeps_naming_the_same_page_stops_the_query(
    issuer, gateway_answers
):
    body = paged(
        FIXTURES.joinpath("consulta_preproduccion_2026-08-01.xml").read_text(),
        ("B27593136", "PRU-20260801-0001", "01-08-2026"),
    )
    gateway_answers.set(gateway.Reply(kind=gateway.ANSWERED, aeat_status=200, aeat_body=body))
    assert (
        code_of(lambda: run("verifactu.aeat.query", {"issuer_nif": "B27593136", "year": 2026, "month": 8}))
        == "verifactu.aeat_unreachable"
    )
    assert len(gateway_answers.calls) == 2
    assert not AeatRecord.objects.exists()


def test_the_chain_is_recovered_on_the_last_record_the_aeat_holds(
    issuer, gateway_answers
):
    gateway_answers.set(query_reply())
    result = run("verifactu.chain.recover_from_aeat", {"issuer_nif": "B27593136"})
    assert (result.invoice_number, result.found) == ("PRU-20260801-0004", 4)
    assert (
        result.fingerprint
        == "3056799E8B154276ED2F71108D8570168FD8FE345428C5270459C90AEFBF3696"
    )
    head = Chain.objects.get(issuer_nif="B27593136", environment="testing")
    assert (head.anchor_source, head.last_issue_date) == ("aeat", dt.date(2026, 8, 1))


def test_a_query_refused_by_the_aeat_recovers_nothing(
    issuer, gateway_answers
):
    gateway_answers.set(query_reply("play_reviewer_seeded_answer_2026-09-23.xml"))
    assert (
        code_of(
            lambda: run(
                "verifactu.chain.recover_from_aeat", {"issuer_nif": "B27593136"}
            )
        )
        == "verifactu.aeat_refused"
    )
    assert not Chain.objects.filter(anchor_source="aeat").exists()


def test_without_records_at_the_aeat_there_is_nothing_to_recover(
    issuer, gateway_answers
):
    body = query_reply().aeat_body
    empty = re.sub(
        r"<tikLRRC:RegistroRespuestaConsultaFactuSistemaFacturacion>.*</tikLRRC:RegistroRespuestaConsultaFactuSistemaFacturacion>",
        "",
        body,
        flags=re.DOTALL,
    )
    gateway_answers.set(
        gateway.Reply(kind=gateway.ANSWERED, aeat_status=200, aeat_body=empty)
    )
    assert (
        code_of(
            lambda: run(
                "verifactu.chain.recover_from_aeat", {"issuer_nif": "B27593136"}
            )
        )
        == "verifactu.nothing_to_recover"
    )


def test_without_a_gateway_the_aeat_is_not_asked(issuer, settings):
    settings.VERIFACTU_GATEWAY_URL = ""
    assert (
        code_of(lambda: run("verifactu.aeat.query")) == "verifactu.gateway_unavailable"
    )
    assert (
        code_of(lambda: run("verifactu.chain.recover_from_aeat"))
        == "verifactu.gateway_unavailable"
    )
