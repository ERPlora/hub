"""ERPlora's invoices issued by its platform hub: ``invoice.invoice.issue_platform`` writes the invoice and its
VeriFactu record in one transaction, idempotent by the SaaS's id (``platform_ref``); ``invoice.invoice.platform_status``
answers how it stands, ``invoice.invoice.platform_document`` its A4 and ``invoice.invoice.platform_health`` whether the
platform hub can issue now. Real VeriFactu, no mocks.

The case lists come from the old SaaS's own engine (billing/tests/test_hub_invoices.py, test_invoice_dedup.py,
test_invoice_environment.py; hubs/main/tests/test_platform.py): one invoice per Stripe invoice whatever the
deliveries, the environment by deployment, the QR only from a record.
"""

import copy

import pytest
from django.utils.html import escape
from live.context import system_context
from live.errors import OperationError

from apps.invoice.models import Invoice, InvoiceSeries
from apps.invoice.tests.conftest import A, HUB_DB, HUB_DB_COMMITTED, run
from apps.invoice.tests.manual import LINE, manual, page
from apps.invoice.tests.test_platform import BODY, CREDIT_NOTE, free_month, line
from apps.verifactu.models.config import Config
from apps.verifactu.models.records import Record
from base.tenancy.tests.concurrency import at_once

pytestmark = HUB_DB

#: ERPlora's own hub is a business with its own database, as every other: here, business A.
PLATFORM = A
#: ERPlora's identity with a test tax ID (never the real seal's NIF in a test).
PLATFORM_ISSUER = {
    "legal_name": "ERPLORA CLOUD SL",
    "tax_id": "B12345674",
    "address": "Avda. de Lisboa, 17, 2º C",
    "postal_code": "28822",
    "city": "Coslada",
    "province": "Madrid",
}
AEAT_QR = "https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR?"


def system():
    return system_context(PLATFORM)


def issue(body: dict | None = None):
    return run("invoice.invoice.issue_platform", body or copy.deepcopy(BODY), system())


def status(platform_ref: str = BODY["id"]):
    return run("invoice.invoice.platform_status", {"id": platform_ref}, system())


def document(platform_ref: str = BODY["id"]):
    return run("invoice.invoice.platform_document", {"id": platform_ref}, system())


def code_of(call) -> str:
    with pytest.raises(OperationError) as failed:
        call()
    return failed.value.code


@pytest.fixture
def platform_hub(db, settings):
    """ERPlora's own hub: its slug, its issuer (Invoicing → Issuer) and ERPlora's route; the pre deployment."""
    settings.PLATFORM_HUB_SLUG = PLATFORM.key
    settings.ERPLORA_ENVIRONMENT = "pre"
    run("invoice.issuer.update", PLATFORM_ISSUER, system())
    return PLATFORM


def test_it_issues_the_invoice_and_its_record_in_one_go(platform_hub):
    answer = issue()

    invoice = Invoice.objects.get(platform_ref=BODY["id"])
    record = Record.objects.get(invoice=invoice)
    assert (answer.status, answer.qr, answer.error, answer.already) == (
        "issued",
        record.qr_url,
        None,
        False,
    )
    assert answer.qr.startswith(AEAT_QR)
    assert (
        invoice.number,
        invoice.series_code,
        invoice.sequence,
        invoice.invoice_type,
    ) == (
        "ERP-2026-00123",
        "ERP",
        123,
        "F1",
    )
    assert (invoice.issuer_name, invoice.issuer_tax_id) == (
        "ERPLORA CLOUD SL",
        "B12345674",
    )
    assert (invoice.base_amount, invoice.tax_amount, invoice.total_amount) == (
        2999,
        630,
        3629,
    )
    assert str(invoice.issue_date) == "2026-10-15"
    assert record.issuer_nif == "B12345674"
    assert record.invoice_number == "ERP-2026-00123"


def test_the_number_is_the_saas_own_and_no_series_counts_for_it(platform_hub):
    issue()

    series = InvoiceSeries.objects.get(code="ERP", year=2026)
    assert series.current_number == 0
    assert Invoice.objects.get().series == series


def test_a_second_delivery_answers_what_the_first_issued(platform_hub):
    first = issue()

    second = issue()

    assert second.already is True
    assert (second.status, second.qr, second.error) == (first.status, first.qr, None)
    assert Invoice.objects.count() == 1
    assert Record.objects.count() == 1


FREE_ID = "019a0000-0000-7000-8000-000000000003"


def test_a_free_month_is_issued_with_the_plans_price_its_discount_and_a_record_of_zero(platform_hub):
    answer = issue(free_month())

    invoice = Invoice.objects.get(platform_ref=BODY["id"])
    [only] = invoice.lines.all()
    record = Record.objects.get(invoice=invoice)
    assert (answer.status, answer.qr) == ("issued", record.qr_url)
    assert (only.unit_price, only.discount_amount, only.base_amount, only.total_amount) == (2999, 2999, 0, 0)
    assert (invoice.invoice_type, invoice.total_amount, record.total_amount) == ("F1", 0, 0)
    assert "&importe=0.00" in record.qr_url
    assert "<sum1:CuotaTotal>0.00</sum1:CuotaTotal>" in record.xml
    assert "<sum1:ImporteTotal>0.00</sum1:ImporteTotal>" in record.xml
    assert "<sum1:BaseImponibleOimporteNoSujeto>0.00</sum1:BaseImponibleOimporteNoSujeto>" in record.xml


def test_the_document_of_a_free_month_shows_the_plans_price_its_discount_and_zero(platform_hub):
    issue(free_month())

    document = run("invoice.invoice.platform_document", {"id": BODY["id"]}, system())

    assert "<th class=\"num\">Descuento</th>" in document.html
    assert document.html.count("29,99\xa0€") == 2
    assert "0,00\xa0€" in document.html


def test_a_free_month_is_kept_and_read_through_every_door_as_a_paid_invoice(platform_hub):
    free = free_month(id=FREE_ID, number="ERP-2026-00124")
    paid = copy.deepcopy(BODY)
    first = {body["id"]: issue(body) for body in (paid, free)}

    for body in (paid, free):
        again = issue(copy.deepcopy(body))
        assert (again.already, again.status, again.qr) == (True, "issued", first[body["id"]].qr)
        assert status(body["id"]).qr == first[body["id"]].qr
        document = run("invoice.invoice.platform_document", {"id": body["id"]}, system())
        assert document.number == body["number"]
        got = run("invoice.invoice.get", {"number": body["number"]}, system())
        assert got.total_amount == body["total_cents"]
    listed = run("invoice.invoice.list", {}, system())
    assert sorted(row.number for row in listed.rows) == ["ERP-2026-00123", "ERP-2026-00124"]
    assert Record.objects.count() == 2


def test_a_number_another_invoice_holds_is_refused(platform_hub):
    issue()
    other = {**copy.deepcopy(BODY), "id": "019a0000-0000-7000-8000-0000000000ff"}

    assert code_of(lambda: issue(other)) == "invoice.number_taken"
    assert Invoice.objects.count() == 1


def test_a_credit_note_rectifies_the_invoice_of_the_saas_it_names(platform_hub):
    issue()

    answer = issue({**copy.deepcopy(BODY), **copy.deepcopy(CREDIT_NOTE)})

    original = Invoice.objects.get(platform_ref=BODY["id"])
    credit = Invoice.objects.get(platform_ref=CREDIT_NOTE["id"])
    assert answer.status == "issued"
    assert (
        credit.invoice_type,
        credit.rectifies,
        credit.rectification_kind,
        credit.series_code,
    ) == (
        "R1",
        original,
        "I",
        "ERPR",
    )
    assert credit.total_amount == -3629
    # Nothing is left of the original: cancelled, as Invoicing's own rectifications leave it.
    original.refresh_from_db()
    assert original.status == Invoice.Status.CANCELLED
    assert Record.objects.get(invoice=credit).invoice_type == "R1"


def test_a_credit_note_of_an_invoice_the_hub_never_issued_is_404(platform_hub):
    body = {**copy.deepcopy(BODY), **copy.deepcopy(CREDIT_NOTE)}

    assert code_of(lambda: issue(body)) == "invoice.platform_original_unknown"
    assert Invoice.objects.count() == 0


def test_above_400_euros_without_a_tax_id_nothing_is_issued(platform_hub):
    body = copy.deepcopy(BODY)
    body["recipient"]["tax_id"] = ""
    body["lines"] = [line(net_cents=34710, tax_cents=7289, total_cents=41999)]
    body.update(net_cents=34710, tax_cents=7289, total_cents=41999)

    assert code_of(lambda: issue(body)) == "invoice.platform_recipient_required"
    assert Invoice.objects.count() == 0


def test_a_body_out_of_shape_is_refused_with_its_reason(platform_hub):
    body = copy.deepcopy(BODY)
    body["tax_treatment"] = "mystery"
    body["lines"][0]["tax_treatment"] = "mystery"

    with pytest.raises(OperationError) as refused:
        issue(body)

    assert (refused.value.status, refused.value.code) == (
        422,
        "invoice.platform_tax_treatment_unknown",
    )
    assert "mystery" in refused.value.message


def test_a_refusal_of_verifactu_undoes_the_invoice(platform_hub):
    # VeriFactu cannot declare an operation without its description: its 409 undoes the whole issue.
    body = copy.deepcopy(BODY)
    body["lines"][0]["description"] = ""

    assert code_of(lambda: issue(body)).startswith("verifactu.")
    assert Invoice.objects.count() == 0
    assert Record.objects.count() == 0


def test_in_pre_the_record_files_in_testing(platform_hub, settings):
    settings.ERPLORA_ENVIRONMENT = "pre"

    issue()

    assert Record.objects.get().environment == Record.Environment.TESTING


def test_in_prod_the_record_files_in_production_whatever_the_configuration_says(
    platform_hub, settings
):
    settings.ERPLORA_ENVIRONMENT = "prod"
    settings.VERIFACTU_PRODUCTION_ENABLED = True
    assert Config.objects.filter(environment=Config.Environment.PRODUCTION).count() == 0

    issue()

    assert Record.objects.get().environment == Record.Environment.PRODUCTION


def test_in_prod_while_erplora_has_not_opened_real_filing_it_files_in_testing(
    platform_hub, settings
):
    # ERPlora's own invoices skip no lock.
    settings.ERPLORA_ENVIRONMENT = "prod"
    settings.VERIFACTU_PRODUCTION_ENABLED = False

    issue()

    assert Record.objects.get().environment == Record.Environment.TESTING


def test_an_invoice_without_its_record_yet_is_issuing_and_then_issued(
    platform_hub, monkeypatch
):
    from live.operations import UnknownOperation

    from apps.invoice.services import issuing as invoicing

    real = invoicing.get_operation

    def without_verifactu(name):
        if name == invoicing.VERIFACTU_RECORD:
            raise UnknownOperation(name)
        return real(name)

    monkeypatch.setattr(invoicing, "get_operation", without_verifactu)
    assert issue().status == "issuing"
    assert status().status == "issuing"
    assert "QR tributario" not in document().html
    monkeypatch.undo()

    invoice = Invoice.objects.get()
    run("verifactu.record.create", {"invoice_id": str(invoice.id)}, system())

    # The SaaS mails the payer's PDF the moment it hears «issued»: by then the PDF carries the QR it answers.
    issued = status()
    assert issued.status == "issued"
    assert f'alt="{escape(issued.qr)}"' in document().html


@pytest.mark.parametrize("aeat", ["accepted", "accepted_with_errors", "rejected"])
def test_its_status_follows_its_record(platform_hub, aeat):
    issue()
    Record.objects.update(
        status=aeat, aeat_code="1100" if aeat != "accepted" else "", aeat_message="Bad"
    )

    answer = status()

    assert answer.status == aeat
    assert answer.qr.startswith(AEAT_QR)
    if aeat == "accepted":
        assert answer.error is None
    else:
        assert answer.error.model_dump() == {"code": "1100", "message": "Bad"}


def test_erploras_paper_prints_its_eu_vat_number_while_the_aeat_gets_its_bare_tax_id(
    platform_hub, settings
):
    # ERPlora is registered for intra-EU operations (ROI): every invoice of its own prints «ES» before its tax ID; the
    # AEAT refuses the prefix, so VeriFactu's record and its QR keep the tax ID as it is.
    settings.PLATFORM_ISSUER_TAX_ID = PLATFORM_ISSUER["tax_id"]
    answer = issue()

    got = run("invoice.invoice.get", {"number": BODY["number"]}, system())
    document = run("invoice.invoice.platform_document", {"id": BODY["id"]}, system())
    record = Record.objects.get()

    assert (got.issuer_tax_id, got.issuer_vat_number) == ("B12345674", "ESB12345674")
    assert "NIF: ESB12345674" in document.html
    assert record.issuer_nif == "B12345674"
    assert "<sum1:IDEmisorFactura>B12345674</sum1:IDEmisorFactura>" in record.xml
    assert "nif=B12345674&" in answer.qr and "ESB12345674" not in answer.qr


def test_the_status_of_an_invoice_it_never_issued_is_404(platform_hub):
    assert code_of(status) == "invoice.platform_unknown"


@pytest.mark.parametrize("record_status", ["pending", "sent", "accepted", "accepted_with_errors", "rejected"])
def test_its_document_is_the_a4_of_invoicing_with_the_qr_its_status_answers(platform_hub, record_status):
    issue()
    Record.objects.update(status=record_status)

    answer = status()
    page = document()

    # In the document's language (the SaaS's ``language``), with its record's QR from the moment it is issued: the
    # AEAT counts an invoice as issued once its record exists and the QR is on it, whatever the AEAT answers later.
    assert page.number == "ERP-2026-00123"
    assert "ERPLORA CLOUD SL" in page.html and "Factura" in page.html
    assert "QR tributario" in page.html
    assert "VERI*FACTU" in page.html
    assert "data:image/svg+xml" in page.html
    assert f'alt="{escape(answer.qr)}"' in page.html


STRIPES_TEXT = "Tiempo restante en ERPlora Hub - Starter después del 04 Dec 2026 (a €29.99/mes)"


def test_its_document_prints_a_lines_price_and_date_in_its_language_while_the_line_and_record_keep_stripes(
    platform_hub,
):
    body = copy.deepcopy(BODY)
    body["lines"] = [line(description=STRIPES_TEXT)]
    issue(body)

    document = run("invoice.invoice.platform_document", {"id": BODY["id"]}, system())

    assert "después del 4 de diciembre de 2026 (a 29,99\xa0€/mes)" in document.html
    assert "€29.99" not in document.html
    assert "04 Dec 2026" not in document.html
    invoice = Invoice.objects.get(platform_ref=BODY["id"])
    assert [kept.description for kept in invoice.lines.all()] == [STRIPES_TEXT]
    assert invoice.description == STRIPES_TEXT
    assert STRIPES_TEXT in Record.objects.get(invoice=invoice).xml


def test_an_invoice_the_business_makes_by_hand_prints_its_lines_as_they_were_written(platform_hub):
    written = {**LINE, "description": "Consulting 04 Dec 2026 (a €29.99/hora)"}
    answer = manual(system(), lines=[written])

    assert "Consulting 04 Dec 2026 (a €29.99/hora)" in page(answer, "es")


def test_the_document_of_an_invoice_it_never_issued_is_404(platform_hub):
    assert (
        code_of(
            lambda: run(
                "invoice.invoice.platform_document", {"id": BODY["id"]}, system()
            )
        )
        == "invoice.platform_unknown"
    )


def test_it_is_healthy_only_with_its_issuer(db, settings):
    settings.PLATFORM_HUB_SLUG = PLATFORM.key
    settings.ERPLORA_ENVIRONMENT = "pre"

    unconfigured = run("invoice.invoice.platform_health", {}, system())
    run("invoice.issuer.update", PLATFORM_ISSUER, system())
    configured = run("invoice.invoice.platform_health", {}, system())

    assert (unconfigured.ready, configured.ready) == (False, True)
    assert unconfigured.detail
    assert configured.detail == ""


def test_in_prod_it_is_not_ready_while_real_filing_is_closed(platform_hub, settings):
    # The SaaS charges live only while this answers ready: a real charge with filing closed would carry an invoice
    # the AEAT never registers for real.
    settings.ERPLORA_ENVIRONMENT = "prod"
    settings.VERIFACTU_PRODUCTION_ENABLED = False

    health = run("invoice.invoice.platform_health", {}, system())

    assert (health.ready, "AEAT" in health.detail) == (False, True)


@pytest.mark.parametrize(
    ("where", "opened"), [("prod", True), ("pre", False), ("pre", True)]
)
def test_it_is_ready_in_prod_with_real_filing_open_and_in_pre_whatever_the_server_says(
    platform_hub, settings, where, opened
):
    settings.ERPLORA_ENVIRONMENT = where
    settings.VERIFACTU_PRODUCTION_ENABLED = opened

    health = run("invoice.invoice.platform_health", {}, system())

    assert (health.ready, health.detail) == (True, "")


# ── Two deliveries at once (Review Focus 4: the reconcile of the SaaS posting again) ────────────────


@pytest.fixture
def committed_platform_hub(factory_data, plan_with_room, settings):
    settings.PLATFORM_HUB_SLUG = PLATFORM.key
    settings.ERPLORA_ENVIRONMENT = "pre"
    run("invoice.issuer.update", PLATFORM_ISSUER, system())


@HUB_DB_COMMITTED
def test_the_same_invoice_delivered_twice_at_once_is_one_invoice_and_one_record(
    committed_platform_hub,
):
    first, second = at_once(issue, issue)

    assert not isinstance(first, Exception), first
    assert not isinstance(second, Exception), second
    assert sorted([first.already, second.already]) == [False, True]
    assert first.qr == second.qr
    assert Invoice.objects.count() == 1
    assert Record.objects.count() == 1
