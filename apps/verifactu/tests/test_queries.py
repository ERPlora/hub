"""The reads of the verifactu app (VERIFACTU-F12, F16–F19, F26, F27, F31): lists with their search, filters, order
and pages, a record's whole detail and why it waits, an invoice's record for the documents, the queue, the audit
trail searchable in both languages, the summaries, the chains and the configuration.

Cases from the current module's ``list_filters``, ``record_detail_fields``, ``events_list*`` and
``events_list_message_words``.
"""

import datetime as dt

import pytest
from django.apps import apps
from django.db import connections
from django.db.models import Count
from django.test.utils import CaptureQueriesContext
from django.utils import timezone, translation
from live.context import system_context
from live.operations import registry
from pydantic import ValidationError

from apps.verifactu import certificates, queries
from apps.verifactu.models.aeat_records import AeatRecord
from apps.verifactu.models.audit import Event
from apps.verifactu.models.chains import SendControl
from apps.verifactu.models.config import Config, OwnCertificate
from apps.verifactu.models.records import Record
from apps.verifactu.tests.conftest import (
    HUB_DB,
    A,
    RECIPIENT,
    accepted_by_the_aeat_of_testing,
    b64,
    ctx_for,
    make_p12,
    manual,
    run,
)
from base.tenancy.context import current_alias

pytestmark = HUB_DB


@pytest.fixture(autouse=True)
def storage(settings):
    """The key that keeps the own certificates: one uploaded here opens, as on a server set up."""
    settings.FISCAL_CERTIFICATE_KEY = certificates.generate_key()


@pytest.fixture
def server_ready(settings):
    """The prod deployment opened by ERPlora, with its gateway: what the route lacks is all that is left."""
    settings.ERPLORA_ENVIRONMENT = "prod"
    settings.VERIFACTU_PRODUCTION_ENABLED = True
    settings.VERIFACTU_GATEWAY_URL = "http://saas.internal:8001"


def ticket(price=1000):
    invoice = manual(
        [
            {
                "description": "Cut",
                "quantity": "1",
                "unit_price": price,
                "tax_rate": "21",
            }
        ],
        series_code="TICKET",
    )
    return Record.objects.get(
        pk=run("verifactu.record.create", {"invoice_id": str(invoice.id)}).record.id
    )


@pytest.fixture
def three(issuer):
    return [ticket(1000), ticket(2000), ticket(3000)]


def numbers(page) -> list[str]:
    return [row.invoice_number for row in page.rows]


# Records (VERIFACTU-F16)


def test_the_last_sealed_comes_first(three):
    page = run("verifactu.record.list")
    assert numbers(page) == [record.invoice_number for record in reversed(three)]
    assert (page.total, page.limit, page.offset) == (3, 50, 0)
    row = page.rows[0]
    assert (
        row.sequence,
        row.record_type,
        row.environment,
        row.status,
        row.total_amount,
    ) == (3, "alta", "testing", "pending", 3630)


def test_search_by_invoice_number_issuer_name_or_tax_id(three):
    assert numbers(run("verifactu.record.list", {"search": three[1].invoice_number})) == [three[1].invoice_number]
    assert run("verifactu.record.list", {"search": "B12345674"}).total == 3
    assert run("verifactu.record.list", {"search": "peluquería ana"}).total == 3
    assert run("verifactu.record.list", {"search": "nobody"}).total == 0


def test_a_sequence_number_alone_finds_its_record(three):
    assert [
        row.sequence for row in run("verifactu.record.list", {"search": "#2"}).rows
    ] == [2]


def test_filters_by_status_type_environment_dates_and_total(three):
    Record.objects.filter(pk=three[0].id).update(status="rejected")
    assert numbers(run("verifactu.record.list", {"status": "rejected"})) == [
        three[0].invoice_number
    ]
    assert run("verifactu.record.list", {"record_type": "anulacion"}).total == 0
    assert run("verifactu.record.list", {"invoice_type": "F2"}).total == 3
    assert run("verifactu.record.list", {"environment": "production"}).total == 0
    today = timezone.localdate()
    assert (
        run(
            "verifactu.record.list",
            {"issue_date_from": today.isoformat(), "issue_date_to": today.isoformat()},
        ).total
        == 3
    )
    assert (
        run(
            "verifactu.record.list",
            {"issue_date_from": (today + dt.timedelta(days=1)).isoformat()},
        ).total
        == 0
    )
    assert numbers(
        run(
            "verifactu.record.list",
            {"total_amount_from": 2000, "total_amount_to": 2500},
        )
    ) == [three[1].invoice_number]


def test_sort_by_a_column_with_a_stable_tie_break(three):
    assert [
        row.sequence
        for row in run("verifactu.record.list", {"sort": "sequence", "dir": "asc"}).rows
    ] == [1, 2, 3]
    assert [
        row.total_amount
        for row in run(
            "verifactu.record.list", {"sort": "total_amount", "dir": "desc"}
        ).rows
    ] == [3630, 2420, 1210]


def test_pages(three):
    page = run("verifactu.record.list", {"limit": 2, "offset": 2})
    assert (len(page.rows), page.total) == (1, 3)


# Corrections in the list (VERIFACTU-F24)


def correct(record: Record) -> Record:
    return Record.objects.get(
        pk=run("verifactu.record.correct", {"record_id": str(record.id)}).record.id
    )


def correction_of(page, record: Record) -> tuple[str, object]:
    [row] = [row for row in page.rows if row.id == record.id]
    return row.correction_status, row.corrected_by_id


def test_a_rejection_not_corrected_yet_is_pending_in_the_list(three):
    Record.objects.filter(pk=three[0].id).update(status="rejected")
    Record.objects.filter(pk=three[1].id).update(status="accepted_with_errors")
    page = run("verifactu.record.list")
    assert correction_of(page, three[0]) == ("pending", None)
    assert correction_of(page, three[1]) == ("pending", None)


def test_a_corrected_rejection_points_to_the_record_that_corrects_it(three):
    Record.objects.filter(pk=three[0].id).update(status="rejected")
    new = correct(three[0])
    page = run("verifactu.record.list")
    assert correction_of(page, three[0]) == ("corrected", new.id)
    # The correction itself waits in the queue: nothing to correct about it yet.
    assert correction_of(page, new) == ("not_applicable", None)


def test_a_rejected_correction_is_pending_and_its_rejection_stays_corrected(three):
    # Only the last record of the invoice is corrected (VERIFACTU-F24): the chain of corrections reads one by one.
    Record.objects.filter(pk=three[0].id).update(status="rejected")
    first = correct(three[0])
    Record.objects.filter(pk=first.id).update(status="rejected")
    page = run("verifactu.record.list")
    assert correction_of(page, three[0]) == ("corrected", first.id)
    assert correction_of(page, first) == ("pending", None)


@pytest.mark.parametrize("status", ["pending", "sent", "accepted"])
def test_a_registration_the_aeat_did_not_reject_has_nothing_to_correct(three, status):
    Record.objects.filter(pk=three[0].id).update(status=status)
    assert correction_of(run("verifactu.record.list"), three[0]) == (
        "not_applicable",
        None,
    )


def test_a_rejected_cancellation_is_not_corrected_but_cancelled_again(three):
    # «Correct» is for a registration (alta); a rejected cancellation is answered with another cancellation (F30).
    cancellation = run(
        "verifactu.record.cancel",
        {"record_id": str(three[0].id), "reason": "Issued by error"},
    ).record
    Record.objects.filter(pk=cancellation.id).update(status="rejected")
    page = run("verifactu.record.list")
    [row] = [row for row in page.rows if row.id == cancellation.id]
    assert (row.record_type, row.correction_status) == ("anulacion", "not_applicable")


def test_filters_the_rejections_pending_or_already_corrected(three):
    Record.objects.filter(pk__in=[three[0].id, three[1].id]).update(status="rejected")
    Record.objects.filter(pk=three[2].id).update(status="accepted_with_errors")
    new = correct(three[1])
    pending = run("verifactu.record.list", {"correction_status": "pending"})
    assert numbers(pending) == [three[2].invoice_number, three[0].invoice_number]
    assert pending.total == 2
    corrected = run("verifactu.record.list", {"correction_status": "corrected"})
    assert [(row.id, row.corrected_by_id) for row in corrected.rows] == [
        (three[1].id, new.id)
    ]
    # With the other filters, as any other.
    assert numbers(
        run(
            "verifactu.record.list",
            {"correction_status": "pending", "status": "rejected"},
        )
    ) == [three[0].invoice_number]


def test_the_corrections_cost_no_query_per_row(issuer):
    # One subquery in the page's SELECT, never one query per rejected row, in the business's database or in control's.
    def queries_listing() -> tuple[int, int]:
        with (
            CaptureQueriesContext(connections[current_alias()]) as on_the_business,
            CaptureQueriesContext(connections["default"]) as on_control,
        ):
            page = run("verifactu.record.list")
        assert page.total == Record.objects.count()
        return len(on_the_business), len(on_control)

    one = ticket(1000)
    Record.objects.filter(pk=one.id).update(status="rejected")
    with_one = queries_listing()
    for price in (2000, 3000, 4000):
        record = ticket(price)
        Record.objects.filter(pk=record.id).update(status="rejected")
        correct(record)
    assert queries_listing() == with_one


def test_a_record_says_whether_it_is_corrected_and_by_which(three):
    Record.objects.filter(pk=three[0].id).update(status="rejected")
    pending = run("verifactu.record.get", {"record_id": str(three[0].id)})
    assert (pending.correction_status, pending.corrected_by_id, pending.can_correct) == (
        "pending",
        None,
        True,
    )
    new = correct(three[0])
    corrected = run("verifactu.record.get", {"record_id": str(three[0].id)})
    assert (
        corrected.correction_status,
        corrected.corrected_by_id,
        corrected.can_correct,
    ) == ("corrected", new.id, False)
    assert run("verifactu.record.get", {"record_id": str(new.id)}).corrects_id == three[0].id


# A record (VERIFACTU-F17, F18)


def test_a_record_is_read_whole_by_its_invoices_number(three):
    detail = run("verifactu.record.get", {"invoice_number": three[1].invoice_number})
    assert detail.id == three[1].id
    assert detail.previous_fingerprint == three[0].fingerprint
    assert detail.previous_number == three[0].invoice_number
    assert detail.fingerprint == three[1].fingerprint
    assert detail.qr_svg.startswith("data:image/svg+xml;base64,")
    assert (
        detail.can_transmit is True
        and detail.can_correct is False
        and detail.can_cancel is True
    )
    assert [event.kind for event in detail.events] == ["record_created"]
    assert detail.events[0].message.startswith("Registration record #2 sealed")


def test_a_record_that_waits_says_why(three, settings):
    settings.VERIFACTU_GATEWAY_URL = ""
    detail = run("verifactu.record.get", {"record_id": str(three[0].id)})
    assert {reason.code for reason in detail.waiting} == {"gateway_unavailable"}
    # Its XML was built when it was sealed: the submission it would go in can be read already.
    assert detail.envelope.startswith("<?xml")
    with translation.override("es"):
        detail = run(
            "verifactu.record.get",
            {"record_id": str(three[0].id)},
            ctx_for(language="es"),
        )
    assert "pasarela" in " ".join(reason.message for reason in detail.waiting)


def test_a_record_waiting_for_the_aeat_says_until_when(three, settings):
    settings.VERIFACTU_GATEWAY_URL = "http://saas.internal:8001"
    SendControl.objects.update(next_send_at=timezone.now() + dt.timedelta(seconds=40))
    detail = run("verifactu.record.get", {"record_id": str(three[0].id)})
    assert [reason.code for reason in detail.waiting] == ["aeat_wait"]
    assert detail.envelope.startswith(
        '<?xml version="1.0" encoding="UTF-8"?><soapenv:Envelope'
    )


def test_a_record_in_the_aeat_does_not_wait(three):
    Record.objects.filter(pk=three[0].id).update(status="accepted", csv="A-1")
    detail = run("verifactu.record.get", {"record_id": str(three[0].id)})
    assert detail.waiting == []
    assert detail.can_transmit is False


def test_a_record_that_does_not_exist_is_not_found(issuer):
    from live.errors import NotFound

    with pytest.raises(NotFound):
        run("verifactu.record.get", {"invoice_number": "NOPE"})


def test_an_invoices_record_for_its_documents(issuer, invoice_does_not_seal):
    # ``ticket()`` seals by a direct call; ``other`` was issued while VeriFactu could not seal it yet.
    record = ticket()
    found = run("verifactu.record.by_invoice", {"invoice_id": str(record.invoice_id)})
    assert (found.record.id, found.record.qr_url, found.record.status) == (
        record.id,
        record.qr_url,
        "pending",
    )
    other = manual(**RECIPIENT)
    assert (
        run("verifactu.record.by_invoice", {"invoice_id": str(other.id)}).record is None
    )


def test_an_invoice_that_does_not_exist_is_not_found_as_in_invoicing(issuer):
    from live.errors import NotFound

    with pytest.raises(NotFound) as unknown:
        run("verifactu.record.by_invoice", {"invoice_id": "01a25eca-0000-7000-8000-000000000000"})
    assert unknown.value.code == "invoice.not_found"


# The queue (VERIFACTU-F20–F22)


def test_the_queue_is_what_is_not_in_the_aeat_yet(three):
    Record.objects.filter(pk=three[0].id).update(status="accepted")
    Record.objects.filter(pk=three[1].id).update(status="rejected")
    Record.objects.filter(pk=three[2].id).update(
        status="sent", attempts=2, wait_reason="unknown"
    )
    page = run("verifactu.contingency.list")
    assert numbers(page) == [three[2].invoice_number]
    row = page.rows[0]
    assert (row.attempts, row.status) == (2, "sent")
    assert row.last_error.startswith("the submission left and no answer came back")


def test_the_queue_is_searched_by_invoice_or_error(three):
    Record.objects.filter(pk=three[0].id).update(
        wait_reason="refused", wait_detail="Not the declared NIF."
    )
    assert numbers(run("verifactu.contingency.list", {"search": "declared NIF"})) == [
        three[0].invoice_number
    ]
    assert numbers(
        run("verifactu.contingency.list", {"search": three[1].invoice_number})
    ) == [three[1].invoice_number]


# The audit trail (VERIFACTU-F31)


def test_events_newest_first_in_the_readers_language(three):
    page = run("verifactu.event.list")
    assert page.total == 3
    assert (
        page.rows[0].message
        == f"Registration record #3 sealed for invoice {three[2].invoice_number}."
    )
    assert page.rows[0].invoice_number == three[2].invoice_number


def test_events_are_found_by_the_words_that_show_in_spanish_or_english(three):
    assert run("verifactu.event.list", {"search": "sealed"}).total == 3
    assert run("verifactu.event.list", {"search": "sellado"}).total == 3
    assert (
        run(
            "verifactu.event.list", {"search": f"sellado {three[0].invoice_number}"}
        ).total
        == 1
    )
    assert run("verifactu.event.list", {"search": "registro creado"}).total == 3


def test_events_filter_by_type_severity_and_day(three):
    Event.objects.create(
        kind="chain_broken", severity="critical", message_key="chain_broken", params={}
    )
    assert run("verifactu.event.list", {"kind": "chain_broken"}).total == 1
    assert run("verifactu.event.list", {"severity": "critical"}).total == 1
    today = timezone.localdate().isoformat()
    assert (
        run("verifactu.event.list", {"date_from": today, "date_to": today}).total == 4
    )


def test_a_row_the_catalogue_cannot_read_stays_listed(issuer):
    Event.objects.create(kind="config_changed", message_key="unknown_key", params={})
    assert run("verifactu.event.list").rows[0].message == "unknown_key"


# Summaries (VERIFACTU-F31, F32)


@pytest.fixture
def one_per_status(three):
    """A record in each status: pending, sent without an answer, accepted, accepted with errors and rejected."""
    records = [*three, ticket(4000), ticket(5000)]
    for record, status in zip(records, Record.Status.values, strict=True):
        Record.objects.filter(pk=record.id).update(status=status)
    return records


def test_the_compliance_summary_counts_each_record_once(one_per_status):
    summary = run("verifactu.stats.compliance_summary")
    assert (
        summary.not_in_aeat_count,
        summary.queued_count,
        summary.rejected_count,
        summary.in_aeat_count,
        summary.total,
    ) == (3, 2, 1, 2, 5)


def test_no_figure_of_the_compliance_summary_is_named_after_a_status_it_does_not_count(one_per_status):
    """The assistant reads the summary by its names: what is not in the AEAT yet, called «pending», was told as the
    pending records and the rejected were added to it a second time."""
    answer = run("verifactu.stats.compliance_summary").model_dump()
    named_after = {f"{status}_count": status for status in Record.Status.values}
    in_status = dict(Record.objects.values_list("status").annotate(total=Count("id")))
    assert "rejected_count" in answer  # positive control: a figure that counts exactly its status keeps its name
    assert {name: answer[name] for name in answer if name in named_after} == {
        name: in_status[named_after[name]] for name in answer if name in named_after
    }


def test_the_homes_panel_shows_what_waits_in_the_queue_plus_what_was_rejected(one_per_status):
    """The «VeriFactu pending» panel and the assistant read the same figure, whose parts add up to it once."""
    (panel,) = [widget for widget in apps.get_app_config("verifactu").widgets if widget.key == "pending"]
    answer = run(panel.operation).model_dump()
    assert answer[panel.map["value"]] == answer["queued_count"] + answer["rejected_count"] == 3


def test_the_homes_panel_counts_a_rejected_invoice_once_however_many_times_it_was_corrected(three):
    """Each correction the AEAT rejects again is one more record of the same invoice: only the last one is pending."""
    Record.objects.update(status="accepted")
    last = three[0]
    for _ in range(2):
        Record.objects.filter(pk=last.id).update(status="rejected")
        last = correct(last)
    Record.objects.filter(pk=last.id).update(status="rejected")
    summary = run("verifactu.stats.compliance_summary")
    assert (summary.not_in_aeat_count, summary.rejected_count) == (1, 1)
    assert Record.objects.filter(status="rejected").count() == 3  # positive control: three rejected records


@pytest.mark.parametrize("answer", ["rejected", "accepted_with_errors"])
def test_a_registration_whose_correction_the_aeat_accepted_is_in_the_aeat_once(three, answer):
    Record.objects.update(status="accepted")
    Record.objects.filter(pk=three[0].id).update(status=answer)
    Record.objects.filter(pk=correct(three[0]).id).update(status="accepted")
    summary = run("verifactu.stats.compliance_summary")
    assert (summary.not_in_aeat_count, summary.rejected_count, summary.in_aeat_count, summary.total) == (0, 0, 3, 3)


def test_the_assistant_is_told_which_figure_answers_what_is_not_in_the_aeat():
    assert registry["verifactu.stats.compliance_summary"].ai_spec().description == (
        "How many VeriFactu records of invoices are not in the AEAT yet (not_in_aeat_count, the figure of the Home's "
        "panel of what VeriFactu has pending) and its two parts, which already add up to it: the ones in the queue, "
        "waiting to go out or for the AEAT's answer (queued_count), and the ones the AEAT rejected (rejected_count). "
        "Also how many are in the AEAT (in_aeat_count) and in total: whether every invoice reached the AEAT."
    )


def test_records_by_status_has_every_status(three):
    rows = run("verifactu.stats.records_by_status").rows
    assert [(row.status, row.total) for row in rows] == [
        ("pending", 3),
        ("sent", 0),
        ("accepted", 0),
        ("accepted_with_errors", 0),
        ("rejected", 0),
    ]
    assert rows[0].label == "Pending"


def test_the_queue_summary(three):
    summary = run("verifactu.stats.contingency_summary")
    assert (summary.queued_count, summary.overdue_count, summary.severity) == (
        3,
        3,
        "warning",
    )
    Record.objects.update(status="accepted")
    assert run("verifactu.stats.contingency_summary").severity == "ok"
    Record.objects.filter(pk=three[0].id).update(status="pending", attempts=3)
    assert run("verifactu.stats.contingency_summary").severity == "danger"


def test_the_latest_events(three):
    assert len(run("verifactu.stats.events_recent", {"limit": 2}).rows) == 2


# The chain and the AEAT's photo (VERIFACTU-F26, F27)


def test_the_chain_status_of_the_issuer(three):
    status = run("verifactu.chain.status")
    assert (status.issuer_nif, status.environment) == ("B12345674", "testing")
    [head] = status.chains
    assert (head.sequence, head.last_number, head.last_fingerprint, head.valid) == (
        3,
        three[2].invoice_number,
        three[2].fingerprint,
        None,
    )


def test_the_aeats_photo(issuer):
    AeatRecord.objects.create(
        issuer_nif="B12345674",
        environment="testing",
        invoice_number="T-1",
        fingerprint="A" * 64,
        state="Correcto",
    )
    page = run("verifactu.aeat_record.list")
    assert [row.invoice_number for row in page.rows] == ["T-1"]


@pytest.fixture
def photo(issuer):
    """What the AEAT holds after a «Query AEAT»: three records, the last generated first."""
    now = timezone.now()
    rows = [
        ("T-1", dt.date(2026, 1, 10), "a" * 64, "Correcto", "CSV111", now - dt.timedelta(hours=3)),
        ("T-2", dt.date(2026, 2, 10), "b" * 64, "AceptadoConErrores", "CSV222", now - dt.timedelta(hours=2)),
        ("R-3", dt.date(2026, 3, 10), "c" * 64, "Anulado", "", now - dt.timedelta(hours=1)),
    ]
    for number, day, fingerprint, state, csv, generated in rows:
        AeatRecord.objects.create(
            issuer_nif="B12345674",
            environment="testing",
            invoice_number=number,
            issue_date=day,
            fingerprint=fingerprint.upper(),
            state=state,
            csv=csv,
            generated_on=generated,
        )


def test_the_aeats_photo_searches_its_number_fingerprint_or_csv(photo):
    assert numbers(run("verifactu.aeat_record.list")) == ["R-3", "T-2", "T-1"]
    assert numbers(run("verifactu.aeat_record.list", {"search": "t-2"})) == ["T-2"]
    assert numbers(run("verifactu.aeat_record.list", {"search": "bbbb"})) == ["T-2"]
    assert numbers(run("verifactu.aeat_record.list", {"search": "csv111"})) == ["T-1"]
    assert numbers(run("verifactu.aeat_record.list", {"search": "nothing"})) == []


def test_the_aeats_photo_filters_by_its_state_and_issue_days(photo):
    assert numbers(run("verifactu.aeat_record.list", {"state": "Anulado"})) == ["R-3"]
    assert numbers(
        run("verifactu.aeat_record.list", {"issue_date_from": "2026-02-01", "issue_date_to": "2026-02-28"})
    ) == ["T-2"]
    with pytest.raises(ValidationError):
        run("verifactu.aeat_record.list", {"state": "Rejected"})


def test_the_aeats_photo_sorts_by_a_column(photo):
    assert numbers(run("verifactu.aeat_record.list", {"sort": "issue_date", "dir": "asc"})) == ["T-1", "T-2", "R-3"]
    assert numbers(run("verifactu.aeat_record.list", {"sort": "invoice_number", "dir": "asc"})) == ["R-3", "T-1", "T-2"]
    assert numbers(run("verifactu.aeat_record.list", {"sort": "csv", "dir": "desc"}))[0] == "T-2"


# The configuration (VERIFACTU-F04, F08, F12, F34)


def test_the_configuration_starts_in_testing_through_erplora(issuer, settings):
    settings.SAAS_URL = "https://erplora.com"
    settings.VERIFACTU_GATEWAY_URL = ""
    config = run("verifactu.config.get")
    assert (
        config.environment,
        config.route,
        config.can_go_back,
        config.gateway_configured,
    ) == ("testing", "erplora", True, False)
    assert (config.issuer_nif, config.issuer_name) == ("B12345674", "Peluquería Ana SL")
    assert (
        config.declaration_url
        == "https://erplora.com/legal/declaracion-responsable/v1/"
    )
    assert config.account_url == "https://erplora.com"
    assert (
        config.producer.nif,
        config.producer.system_id,
        config.producer.version,
        config.producer.installation,
        config.producer.multiple_ot,
    ) == (
        "B27593136",
        "EC",
        "2.0",
        A.key,
        "S",
    )
    assert config.synced_at is None
    assert {reason.code for reason in config.reasons} == {"gateway_unavailable"}


@pytest.mark.parametrize(
    ("env", "flag", "open_"),
    [("prod", True, True), ("prod", False, False), ("pre", True, False)],
)
def test_production_opens_only_in_prod_with_the_flag(settings, env, flag, open_):
    settings.ERPLORA_ENVIRONMENT = env
    settings.VERIFACTU_PRODUCTION_ENABLED = flag
    assert queries.route.production_open() is open_


def test_erplora_route_in_production_needs_only_the_approved_authorisation(server_ready):
    # No plan gates production any more; ERPlora's route files with the approved authorisation alone, whatever the
    # retired ``live_paid`` column still holds.
    config = Config(route="erplora", representation_status="approved", live_paid=False)
    assert queries.route.route_problem(config, "production", A) == ""
    config.representation_status = "submitted"
    assert queries.route.route_problem(config, "production", A) == "representation_not_approved"
    assert queries.route.route_problem(config, "testing", A) == ""


def test_what_was_sealed_leaves_while_the_route_can_carry_it(server_ready):
    # What was sealed goes to the AEAT while the route can carry it (every ticket with a QR reaches the AEAT).
    config = Config(route="erplora", representation_status="approved")
    assert queries.route.route_problem(config, "production", A) == ""
    config.representation_status = "revoked"
    assert queries.route.route_problem(config, "production", A) == "representation_not_approved"
    assert queries.route.route_problem(config, "testing", A) == ""
    # Live with its own certificate's route fixed, it waits for a certificate and never falls back to the seal.
    live = Config(environment="production", route="own", representation_status="approved")
    assert queries.route.route_problem(live, "production", A) == "own_certificate_missing"


def test_the_configuration_says_why_new_sales_are_refused_only_in_production(
    issuer, server_ready
):
    assert run("verifactu.config.get").issue_blocker is None
    Config.objects.create(environment="production", representation_status="approved")
    # On any plan: the approved authorisation is ERPlora's whole way to the AEAT.
    assert run("verifactu.config.get").issue_blocker is None
    Config.objects.update(representation_status="revoked")
    blocker = run("verifactu.config.get").issue_blocker
    assert blocker.code == "representation_not_approved"
    assert blocker.message.startswith("ERPlora still has to approve your signed authorisation")


def own_certificate(days=30):
    return OwnCertificate.objects.create(
        holder="ANA LOPEZ",
        holder_tax_id="12345678Z",
        kind="personal",
        expires_at=timezone.now() + dt.timedelta(days=days),
        sealed_blob=certificates.seal(make_p12(), "secret"),
        uploaded_by="ana",
        aeat_proof=OwnCertificate.Proof.ACCEPTED,
    )


def test_own_route_in_production_needs_only_its_valid_certificate(server_ready):
    # As in the old Hub (an_own_certificate_needs_no_grant_to_go_live): the business files with its own
    # certificate, so ERPlora's approval does not apply.
    config = Config(environment="production", route="own")
    assert queries.route.route_problem(config, "production", A) == "own_certificate_missing"
    own_certificate(days=-1)
    assert queries.route.route_problem(config, "production", A) == "own_certificate_missing"
    OwnCertificate.objects.all().delete()
    own_certificate()
    assert queries.route.route_problem(config, "production", A) == ""
    assert queries.route.route_problem(config, "testing", A) == ""


def test_the_configuration_lists_everything_that_keeps_it_from_going_live(
    issuer, server_ready
):
    # No plan option among them: VeriFactu is on every plan.
    assert [reason.code for reason in run("verifactu.config.get").live_blockers] == [
        "representation_not_approved",
    ]
    run(
        "verifactu.config.sync",
        {
            "version": 1,
            "hub_status": "past_due",
            "representation": {"status": "approved"},
        },
        system_context(A),
    )
    blockers = run("verifactu.config.get").live_blockers
    assert [reason.code for reason in blockers] == ["hub_not_active"]
    assert blockers[0].message
    run("verifactu.config.sync", {"version": 2, "hub_status": "active"}, system_context(A))
    assert run("verifactu.config.get").live_blockers == []


def test_with_the_own_certificate_no_authorisation_is_asked(issuer, server_ready):
    own_certificate()
    assert run("verifactu.config.get").live_blockers == []
    run("verifactu.config.sync", {"version": 1, "hub_status": "suspended"}, system_context(A))
    assert [r.code for r in run("verifactu.config.get").live_blockers] == ["hub_not_active"]


# The way to production, what «Finish setting up your business» asks


def approve(version: int, status: str = "approved") -> None:
    run(
        "verifactu.config.sync",
        {"version": version, "representation": {"status": status}},
        system_context(A),
    )


def test_erploras_route_is_ready_for_production_with_the_authorisation_approved(issuer):
    # Testing lets ERPlora file without it (``route_ready``); production asks for the signed authorisation, and that
    # is the business's to do, whatever this server lacks (closed and without a gateway here).
    config = run("verifactu.config.get")
    assert (config.route, config.route_ready, config.route_ready_for_production) == (
        "erplora",
        True,
        False,
    )
    for version, status in enumerate(("submitted", "returned"), start=1):
        approve(version, status)
        assert run("verifactu.config.get").route_ready_for_production is False, status
    approve(3)
    assert run("verifactu.config.get").route_ready_for_production is True
    approve(4, "revoked")
    assert run("verifactu.config.get").route_ready_for_production is False


def upload_own_certificate() -> None:
    run(
        "verifactu.certificate.upload",
        {"p12_base64": b64(make_p12()), "password": "secret"},
    )
    accepted_by_the_aeat_of_testing()


def test_the_own_route_is_ready_for_production_with_a_valid_certificate_this_server_opens(
    issuer, settings
):
    upload_own_certificate()
    assert run("verifactu.config.get").route_ready_for_production is True
    # No authorisation is asked of the own route (VERIFACTU-F08).
    assert run("verifactu.config.get").representation.status == "none"
    # A certificate this server's key cannot open is no way to production.
    settings.FISCAL_CERTIFICATE_KEY = certificates.generate_key()
    assert run("verifactu.config.get").route_ready_for_production is False


def test_the_own_route_is_not_ready_once_its_certificate_expires_or_is_removed(issuer):
    upload_own_certificate()
    OwnCertificate.objects.update(expires_at=timezone.now() - dt.timedelta(minutes=1))
    assert run("verifactu.config.get").route_ready_for_production is False
    OwnCertificate.objects.update(expires_at=timezone.now() + dt.timedelta(days=30))
    assert run("verifactu.config.get").route_ready_for_production is True
    run("verifactu.certificate.remove")
    assert run("verifactu.config.get").route_ready_for_production is False


def test_the_certificate_says_whose_it_is_and_when_it_expires(issuer):
    OwnCertificate.objects.create(
        holder="ANA LOPEZ",
        holder_tax_id="12345678Z",
        kind="personal",
        expires_at=timezone.now() + dt.timedelta(days=20, hours=1),
        sealed_blob=b"sealed",
        uploaded_by="ana",
    )
    certificate = run("verifactu.config.get").own_certificate
    assert (
        certificate.loaded,
        certificate.holder,
        certificate.holder_tax_id,
        certificate.kind,
        certificate.expires_in_days,
    ) == (True, "ANA LOPEZ", "12345678Z", "personal", 20)
    assert certificate.uploaded_at is not None
    assert "sealed" not in certificate.model_dump_json()


def test_without_a_certificate_it_says_not_loaded(issuer):
    certificate = run("verifactu.config.get").own_certificate
    assert (certificate.loaded, certificate.holder, certificate.expires_at, certificate.expires_soon) == (
        False,
        "",
        None,
        False,
    )


def certificate_expiring_in(days: int) -> None:
    OwnCertificate.objects.create(
        holder="ANA LOPEZ",
        holder_tax_id="12345678Z",
        kind="personal",
        expires_at=timezone.now() + dt.timedelta(days=days, hours=1),
        sealed_blob=b"sealed",
        uploaded_by="ana",
    )


@pytest.mark.parametrize(("days", "soon"), [(31, False), (30, True), (0, True), (-1, False)])
def test_the_certificate_expires_soon_from_thirty_days_before_until_it_expires(issuer, days, soon):
    certificate_expiring_in(days)
    certificate = run("verifactu.config.get").own_certificate
    assert (certificate.expires_in_days, certificate.expires_soon) == (days, soon)


def test_the_warning_follows_the_server_s_notice_period(issuer, monkeypatch):
    monkeypatch.setattr(queries.config, "EXPIRY_WARNING_DAYS", 10)
    certificate_expiring_in(20)
    assert run("verifactu.config.get").own_certificate.expires_soon is False


def test_with_a_production_record_it_cannot_go_back(three):
    Config.objects.update_or_create(singleton=True, defaults={"environment": "production"})
    Record.objects.filter(pk=three[0].id).update(environment="production")
    assert run("verifactu.config.get").can_go_back is False


def test_the_employee_reads_everything(three):
    employee = ctx_for("hub_employee")
    for name in (
        "verifactu.config.get",
        "verifactu.record.list",
        "verifactu.contingency.list",
        "verifactu.event.list",
        "verifactu.stats.compliance_summary",
        "verifactu.chain.status",
        "verifactu.aeat_record.list",
        "verifactu.diagnostic.last",
    ):
        run(name, {}, employee)


# Sorting the queue and the events (their tables sort on the server)


def test_the_queue_goes_out_order_by_default_and_sorts_by_a_column(three):
    Record.objects.filter(pk=three[0].id).update(attempts=5)
    assert numbers(run("verifactu.contingency.list")) == [record.invoice_number for record in three]
    by_attempts = run("verifactu.contingency.list", {"sort": "attempts", "dir": "desc"})
    assert numbers(by_attempts)[0] == three[0].invoice_number


def test_events_sort_by_when_type_or_severity(three):
    Event.objects.create(kind="chain_broken", severity="critical", message_key="chain_broken", params={})
    first = run("verifactu.event.list", {"sort": "severity", "dir": "desc"}).rows[0]
    assert first.severity == "critical"
    assert run("verifactu.event.list", {"sort": "created_at", "dir": "asc"}).rows[0].kind == "record_created"
