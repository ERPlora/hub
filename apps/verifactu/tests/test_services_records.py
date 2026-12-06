"""Sealing (VERIFACTU-F13, F14), correcting and cancelling (VERIFACTU-F24, F30) with Invoicing's real documents, and the
reaction to Invoicing's notice, the backup when the emission could not seal.
"""

import datetime as dt

import pytest
from django.utils import timezone
from live.errors import Conflict, NotFound, PermissionDenied

from apps.invoice.models import Invoice
from apps.verifactu import chain, xsd
from apps.verifactu.models.audit import Event
from apps.verifactu.models.chains import Chain
from apps.verifactu.models.config import Config
from apps.verifactu.models.records import Record
from apps.verifactu.tests.conftest import HUB_DB, RECIPIENT, A, ctx_for, deliver, manual, run
from apps.verifactu.tests.write_checks import ISSUER_NIF, code_of, create, open_production, outbox, ticket

pytestmark = [HUB_DB, pytest.mark.usefixtures("certificate_key")]


def test_an_issued_invoice_is_sealed_at_its_emission_as_the_first_record_of_its_chain(issuer):
    # Invoicing asks by name inside its own emission, with the issuer's session: the issuer seals it.
    invoice = manual(**RECIPIENT)
    assert invoice.verifactu_status == "sealed"
    record = Record.objects.get(invoice_id=invoice.id)
    assert record.created_by == "tester"
    result = create(invoice)
    assert (result.already, result.record.id) == (True, record.id)
    assert (record.record_type, record.sequence, record.environment, record.status) == (
        "alta",
        1,
        "testing",
        "pending",
    )
    assert (record.invoice_number, record.issue_date, record.invoice_type) == (
        invoice.number,
        invoice.issue_date,
        "F1",
    )
    assert (record.issuer_nif, record.issuer_name) == (ISSUER_NIF, "Peluquería Ana SL")
    assert (record.recipient_name, record.recipient_tax_id) == (
        "Talleres Pérez SL",
        "B12345674",
    )
    assert (record.base_amount, record.tax_amount, record.total_amount) == (
        1000,
        210,
        1210,
    )
    assert record.tax_breakdown == Invoice.objects.get(pk=invoice.id).tax_breakdown
    assert record.previous_fingerprint == "" and record.previous_record is None
    assert record.fingerprint == chain.alta_hash(
        issuer_nif=ISSUER_NIF,
        number=invoice.number,
        issue_date=invoice.issue_date,
        invoice_type="F1",
        tax_amount=210,
        total_amount=1210,
        previous_hash="",
        generated_at=record.generated_at,
    )
    assert record.qr_url == chain.qr_url(
        issuer_nif=ISSUER_NIF,
        number=invoice.number,
        issue_date=invoice.issue_date,
        total_amount=1210,
        environment="testing",
    )
    assert result.record.qr_svg.startswith("data:image/svg+xml;base64,")
    assert Chain.objects.get(issuer_nif=ISSUER_NIF, environment="testing").sequence == 1
    assert outbox("verifactu.record.created") == [
        {
            "record_id": str(record.id),
            "invoice_id": str(invoice.id),
            "invoice_number": invoice.number,
            "record_type": "alta",
            "sequence": 1,
            "environment": "testing",
        }
    ]
    assert Event.objects.get().kind == "record_created"


def test_the_generation_time_is_madrids_with_its_offset(issuer):
    record = Record.objects.get(pk=create(ticket()).record.id)
    moment = dt.datetime.fromisoformat(record.generated_at)
    assert moment.utcoffset() in (dt.timedelta(hours=1), dt.timedelta(hours=2))
    assert record.generated_at == chain.format_timestamp(
        timezone.localtime(record.generated_on)
    )


def test_the_next_record_chains_to_the_previous_one(issuer):
    first = Record.objects.get(pk=create(ticket()).record.id)
    second = Record.objects.get(pk=create(ticket(2000)).record.id)
    assert second.sequence == 2
    assert second.previous_record_id == first.id
    assert (
        second.previous_fingerprint,
        second.previous_number,
        second.previous_issue_date,
    ) == (
        first.fingerprint,
        first.invoice_number,
        first.issue_date,
    )


def test_a_record_the_schema_refuses_is_never_sealed(issuer, at_emission):
    # Always validated at sealing: a record that could never leave would block its chain forever.
    at_emission(lambda row: {"tax_breakdown": [{**row.tax_breakdown[0], "regime": "99"}]})
    with pytest.raises(Conflict) as refused:
        ticket()
    assert refused.value.code == "verifactu.invalid_record"
    assert "ClaveRegimen" in str(refused.value)
    assert not Invoice.objects.exists()
    assert not Record.objects.exists()
    assert not Chain.objects.filter(sequence__gt=0).exists()


def test_the_xml_is_built_when_sealed_and_passes_the_schema(issuer):
    # Nothing of it waits for the account: IndicadorMultiplesOT is always «S» (ERPlora serves many taxpayers).
    record = Record.objects.get(pk=create(ticket()).record.id)
    assert record.fingerprint and record.qr_url
    assert record.xml.startswith("<sum1:RegistroAlta>")
    assert "<sum1:PrimerRegistro>S</sum1:PrimerRegistro>" in record.xml
    assert f"<sum1:NumeroInstalacion>{A.key}</sum1:NumeroInstalacion>" in record.xml
    assert "<sum1:IndicadorMultiplesOT>S</sum1:IndicadorMultiplesOT>" in record.xml
    assert f"<sum1:Huella>{record.fingerprint}</sum1:Huella>" in record.xml
    xsd.validate_record(
        record.xml, obligado_name=record.issuer_name, obligado_nif=record.issuer_nif
    )


def test_the_same_invoice_twice_is_one_record_and_one_number(issuer):
    invoice = ticket()
    first = create(invoice)
    again = create(invoice)
    assert (again.already, again.record.id) == (True, first.record.id)
    by_number = run("verifactu.record.create", {"number": invoice.number})
    assert by_number.record.id == first.record.id
    assert Record.objects.count() == 1
    assert Chain.objects.get().sequence == 1


def test_an_invoice_that_does_not_exist_is_not_found(issuer):
    with pytest.raises(NotFound):
        run("verifactu.record.create", {"number": "NOPE-1"})


def test_whoever_issues_may_record_but_nobody_without_the_permission(issuer):
    invoice = ticket()
    assert create(invoice, ctx_for("hub_employee")).record.sequence == 1
    from live.context import OperationContext

    with pytest.raises(PermissionDenied):
        create(invoice, OperationContext(scope=A, actor="x", permissions=frozenset()))


IMPOSSIBLE = [
    # A quota that does not square with its rate (arithmetic_integrity: «an impossible quota is never sealed»).
    lambda entry: {
        "tax_breakdown": [{**entry, "quota": 500}],
        "tax_amount": 500,
        "total_amount": 1500,
    },
    # The header is not the sum of the breakdown.
    lambda entry: {"tax_amount": 300, "total_amount": 1300},
    # A qualification that charges no tax carrying a quota.
    lambda entry: {
        "tax_breakdown": [{**entry, "qualification": "exempt", "exempt_reason": "E1"}]
    },
    # No description: DescripcionOperacion is mandatory.
    lambda entry: {"description": ""},
    # No breakdown at all.
    lambda entry: {"tax_breakdown": []},
]


@pytest.mark.parametrize("change", IMPOSSIBLE)
def test_an_impossible_record_is_never_sealed_and_its_document_is_not_issued(
    issuer, at_emission, change
):
    # Invoicing asks by name inside its emission: a refusal of VeriFactu would fail again, so it undoes the issue.
    at_emission(lambda row: change(row.tax_breakdown[0]))
    assert code_of(ticket) == "verifactu.impossible_record"
    assert not Invoice.objects.exists()
    assert not Record.objects.exists()
    assert not Chain.objects.filter(sequence__gt=0).exists()


@pytest.mark.parametrize("change", IMPOSSIBLE)
def test_an_impossible_record_is_never_sealed_by_a_later_call_either(
    issuer, invoice_does_not_seal, change
):
    # An invoice issued while VeriFactu could not seal it, whose row changed behind Invoicing's back.
    invoice = ticket()
    entry = Invoice.objects.get(pk=invoice.id).tax_breakdown[0]
    Invoice.objects.filter(pk=invoice.id).update(**change(entry))
    assert code_of(lambda: deliver("invoice.invoice.issued")) == "verifactu.impossible_record"
    assert code_of(lambda: create(invoice)) == "verifactu.impossible_record"
    assert not Record.objects.exists()
    assert not Chain.objects.filter(sequence__gt=0).exists()


def test_a_breakdown_of_more_than_twelve_keys_is_refused_before_sealing(issuer, at_emission):
    # The AEAT admits 12 lines of Desglose; the rest is never dropped in silence.
    entries = [
        {"rate": f"{rate}.00", "base": 1000, "quota": rate * 10}
        for rate in range(1, 14)
    ]
    at_emission(
        lambda row: {
            "tax_breakdown": [{**row.tax_breakdown[0], **entry} for entry in entries],
            "base_amount": 13000,
            "tax_amount": 910,
            "total_amount": 13910,
        }
    )
    with pytest.raises(Conflict) as refused:
        ticket()
    assert refused.value.code == "verifactu.impossible_record"
    assert "13" in str(refused.value)
    assert not Invoice.objects.exists()
    assert not Chain.objects.filter(sequence__gt=0).exists()


def test_a_full_invoice_without_the_customers_tax_id_is_refused_not_downgraded(
    issuer, at_emission
):
    at_emission(lambda row: {"customer_tax_id": ""})
    assert code_of(lambda: manual(**RECIPIENT)) == "verifactu.recipient_required"
    assert not Invoice.objects.exists()
    assert not Record.objects.exists()


def test_a_rectifying_invoice_is_an_alta_by_differences_naming_what_it_rectifies(
    issuer
):
    original = manual(**RECIPIENT)
    create(original)
    rect = run(
        "invoice.invoice.rectify", {"number": original.number, "reason": "Wrong price"}
    ).invoice
    record = Record.objects.get(pk=create(rect).record.id)
    assert (record.record_type, record.invoice_type, record.rectification_kind) == (
        "alta",
        "R1",
        "I",
    )
    assert record.rectified == [
        {
            "issuer_nif": ISSUER_NIF,
            "number": original.number,
            "issue_date": original.issue_date.isoformat(),
        }
    ]
    assert (record.total_amount, record.description) == (-1210, "Wrong price")
    assert (
        "<sum1:TipoRectificativa>I</sum1:TipoRectificativa><sum1:FacturasRectificadas>"
        in record.xml
    )
    xsd.validate_record(
        record.xml, obligado_name=record.issuer_name, obligado_nif=ISSUER_NIF
    )


def test_a_full_invoice_replacing_a_ticket_declares_the_ticket(issuer):
    small = ticket()
    create(small)
    full = run(
        "invoice.invoice.substitute", {"number": small.number, **RECIPIENT}
    ).invoice
    record = Record.objects.get(pk=create(full).record.id)
    assert record.invoice_type == "F3"
    assert record.substituted == [
        {
            "issuer_nif": ISSUER_NIF,
            "number": small.number,
            "issue_date": small.issue_date.isoformat(),
        }
    ]
    assert "<sum1:FacturasSustituidas>" in record.xml


def test_production_has_its_own_chain_and_the_real_sites_qr(issuer, settings):
    open_production(settings)
    create(ticket())
    # In production with its way to the AEAT: the approved authorisation, on any plan.
    Config.objects.filter().update(environment="production", representation_status="approved")
    record = Record.objects.get(pk=create(ticket(2000)).record.id)
    assert (record.environment, record.sequence, record.previous_fingerprint) == (
        "production",
        1,
        "",
    )
    assert record.qr_url.startswith("https://www2.agenciatributaria.gob.es/")


# Correcting and cancelling (VERIFACTU-F24, F30)


def test_a_rejected_registration_is_corrected_with_a_new_one_the_aeat_does_not_hold_yet(
    issuer
):
    # «Alta por rechazo» (the AEAT's web service description, section 9.1.3): the initial alta was rejected, so the
    # invoice is not in the AEAT: S + X.
    record = Record.objects.get(pk=create(ticket()).record.id)
    Record.objects.filter(pk=record.id).update(status="rejected", aeat_code="1100")
    result = run("verifactu.record.correct", {"invoice_number": record.invoice_number})
    new = Record.objects.get(pk=result.record.id)
    assert (new.correction, new.previous_rejection, new.corrects_id, new.sequence) == (
        True,
        "X",
        record.id,
        2,
    )
    assert new.previous_fingerprint == record.fingerprint
    assert (
        "<sum1:Subsanacion>S</sum1:Subsanacion><sum1:RechazoPrevio>X</sum1:RechazoPrevio>"
        in new.xml
    )
    xsd.validate_record(new.xml, obligado_name=new.issuer_name, obligado_nif=new.issuer_nif)
    record.refresh_from_db()
    assert (record.status, record.aeat_code) == ("rejected", "1100")  # never modified


def test_a_rejected_correction_of_a_rejected_registration_still_says_the_aeat_does_not_hold_it(
    issuer
):
    record = Record.objects.get(pk=create(ticket()).record.id)
    Record.objects.filter(pk=record.id).update(status="rejected")
    first = run("verifactu.record.correct", {"record_id": str(record.id)}).record.id
    Record.objects.filter(pk=first).update(status="rejected")
    second = Record.objects.get(pk=run("verifactu.record.correct", {"record_id": str(first)}).record.id)
    assert (second.corrects_id, second.previous_rejection) == (first, "X")


def test_a_rejected_correction_of_a_record_the_aeat_holds_says_there_was_a_rejection(
    issuer
):
    # The AEAT holds the invoice (accepted with errors); its correction was rejected: the next one says S.
    record = Record.objects.get(pk=create(ticket()).record.id)
    Record.objects.filter(pk=record.id).update(status="accepted_with_errors")
    first = run("verifactu.record.correct", {"record_id": str(record.id)}).record.id
    Record.objects.filter(pk=first).update(status="rejected")
    second = Record.objects.get(pk=run("verifactu.record.correct", {"record_id": str(first)}).record.id)
    assert second.previous_rejection == "S"
    assert (
        "<sum1:Subsanacion>S</sum1:Subsanacion><sum1:RechazoPrevio>S</sum1:RechazoPrevio>"
        in second.xml
    )


def test_an_accepted_with_errors_record_is_corrected_without_a_previous_rejection(
    issuer
):
    record = Record.objects.get(pk=create(ticket()).record.id)
    Record.objects.filter(pk=record.id).update(status="accepted_with_errors")
    new = Record.objects.get(
        pk=run("verifactu.record.correct", {"record_id": str(record.id)}).record.id
    )
    assert new.previous_rejection == "N"
    assert "<sum1:Subsanacion>S</sum1:Subsanacion><sum1:TipoFactura>" in new.xml


@pytest.mark.parametrize("status", ["pending", "sent", "accepted"])
def test_only_a_rejected_or_accepted_with_errors_record_is_corrected(issuer, status):
    record = Record.objects.get(pk=create(ticket()).record.id)
    Record.objects.filter(pk=record.id).update(status=status)
    assert (
        code_of(lambda: run("verifactu.record.correct", {"record_id": str(record.id)}))
        == "verifactu.cannot_correct"
    )


def test_a_record_is_corrected_once(issuer):
    record = Record.objects.get(pk=create(ticket()).record.id)
    Record.objects.filter(pk=record.id).update(status="rejected")
    run("verifactu.record.correct", {"record_id": str(record.id)})
    assert (
        code_of(lambda: run("verifactu.record.correct", {"record_id": str(record.id)}))
        == "verifactu.cannot_correct"
    )


def test_the_manager_may_not_correct_nor_cancel(issuer):
    record = Record.objects.get(pk=create(ticket()).record.id)
    with pytest.raises(PermissionDenied):
        run(
            "verifactu.record.correct",
            {"record_id": str(record.id)},
            ctx_for("hub_manager"),
        )
    with pytest.raises(PermissionDenied):
        run(
            "verifactu.record.cancel",
            {"record_id": str(record.id), "reason": "x"},
            ctx_for("hub_manager"),
        )


def test_an_invoice_issued_by_error_is_cancelled_with_a_chained_anulacion(
    issuer
):
    alta = Record.objects.get(pk=create(ticket()).record.id)
    result = run(
        "verifactu.record.cancel",
        {"invoice_number": alta.invoice_number, "reason": "Duplicated ticket"},
    )
    anulacion = Record.objects.get(pk=result.record.id)
    assert (anulacion.record_type, anulacion.cancels_id, anulacion.sequence) == (
        "anulacion",
        alta.id,
        2,
    )
    assert (anulacion.base_amount, anulacion.tax_amount, anulacion.total_amount) == (
        None,
        None,
        None,
    )
    assert anulacion.fingerprint == chain.anulacion_hash(
        issuer_nif=ISSUER_NIF,
        number=alta.invoice_number,
        issue_date=alta.issue_date,
        previous_hash=alta.fingerprint,
        generated_at=anulacion.generated_at,
    )
    assert anulacion.xml.startswith("<sum1:RegistroAnulacion>")
    assert anulacion.description == "Duplicated ticket"
    xsd.validate_record(
        anulacion.xml, obligado_name=anulacion.issuer_name, obligado_nif=ISSUER_NIF
    )
    assert (
        code_of(
            lambda: run(
                "verifactu.record.cancel",
                {"record_id": str(alta.id), "reason": "again"},
            )
        )
        == "verifactu.cannot_cancel"
    )


def test_a_cancellation_after_a_rejected_cancellation_says_so(issuer):
    # «Anulación por rechazo» (the AEAT's web service description, section 9.2.2): the invoice is in the AEAT, its
    # earlier anulación was rejected.
    alta = Record.objects.get(pk=create(ticket()).record.id)
    Record.objects.filter(pk=alta.id).update(status="accepted")
    first = run("verifactu.record.cancel", {"record_id": str(alta.id), "reason": "Duplicated"}).record.id
    assert Record.objects.get(pk=first).previous_rejection == ""
    assert "RechazoPrevio" not in Record.objects.get(pk=first).xml
    Record.objects.filter(pk=first).update(status="rejected")
    again = Record.objects.get(
        pk=run("verifactu.record.cancel", {"record_id": str(alta.id), "reason": "Duplicated"}).record.id
    )
    assert (again.cancels_id, again.previous_rejection) == (alta.id, "S")
    assert "</sum1:IDFactura><sum1:RechazoPrevio>S</sum1:RechazoPrevio>" in again.xml
    xsd.validate_record(again.xml, obligado_name=again.issuer_name, obligado_nif=again.issuer_nif)


def test_a_rejected_registration_is_not_in_the_aeat_and_is_not_cancelled(issuer):
    alta = Record.objects.get(pk=create(ticket()).record.id)
    Record.objects.filter(pk=alta.id).update(status="rejected")
    assert (
        code_of(
            lambda: run(
                "verifactu.record.cancel", {"record_id": str(alta.id), "reason": "x"}
            )
        )
        == "verifactu.cannot_cancel"
    )


# The reaction to Invoicing's notice (the backup when the emission could not seal)


def test_the_invoices_notice_from_the_outbox_seals_its_record(issuer, invoice_does_not_seal):
    invoice = ticket()
    assert invoice.verifactu_status == "unavailable"
    result = deliver("invoice.invoice.issued")
    assert (result.record.invoice_id, result.already) == (invoice.id, False)
    assert deliver("invoice.invoice.issued").already is True


def test_the_notice_of_an_invoice_sealed_at_its_emission_adds_nothing(issuer):
    invoice = ticket()
    sealed = Record.objects.get(invoice_id=invoice.id)
    result = deliver("invoice.invoice.issued")
    assert (result.already, result.record.id) == (True, sealed.id)
    assert Record.objects.count() == 1
    assert Chain.objects.get().sequence == 1


def test_another_notice_is_not_for_verifactu(issuer):
    from apps.verifactu import events

    assert events.react(A, "invoice.invoice.paid", {"invoice_id": "x"}) is None
