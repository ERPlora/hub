"""The QR card of a table on the receipt printer: the queue takes it as one more document, refuses one without the
address its code opens, and an app that does not know the paper yet leaves it failed with a reason a person can act on."""

import pytest
from django.utils import translation
from live.errors import InvalidPayload

from apps.printing.models import PrintJob
from apps.printing.tests.conftest import HUB_DB, enqueue, printer, run
from apps.printing.tests.test_services import claim, failure

pytestmark = HUB_DB

CARD = {
    "title": "Table 4",
    "detail": "Terrace",
    "scan": "Scan to order",
    "qr_data": "https://bar.erplora.com/p/bar/order/9f3K2xQ7aB",
}


def test_the_queue_takes_a_qr_card_for_the_receipt_printer():
    printer("Till")
    queued = enqueue("qr_card", CARD).job
    stored = PrintJob.objects.get(pk=queued.id)
    assert (stored.kind, stored.document_type, stored.usage, stored.status) == ("document", "qr_card", "receipt", "pending")
    assert queued.reference == "Table 4"
    assert {key: stored.document[key] for key in CARD} == CARD


def test_a_qr_card_without_its_address_is_refused_when_it_is_asked_for():
    printer("Till")
    with pytest.raises(InvalidPayload) as refused:
        enqueue("qr_card", {**CARD, "qr_data": ""})
    assert refused.value.fields == {"document": "A QR card needs the address its code opens (“qr_data”)."}
    assert not PrintJob.objects.filter(document_type="qr_card").exists()


def test_an_app_that_does_not_know_the_card_leaves_it_failed_saying_to_update_the_app():
    till = printer("Till")
    queued = enqueue("qr_card", CARD).job
    for attempt in range(1, 6):
        claim(till)
        ack = failure(queued.id, "unknown_document_type", attempt=attempt)
    assert (ack.job.status, ack.job.attempts, ack.job.last_error) == ("failed", 5, "unknown_document_type")
    with translation.override("es"):
        [row] = [row for row in run("printing.job.list").rows if row.id == queued.id]
    assert row.detail == "Último error: Este dispositivo no ha podido preparar el documento. Actualiza la app de ERPlora."


def test_the_queue_names_the_paper_in_the_readers_language():
    with translation.override("es"):
        assert PrintJob.DocumentType("qr_card").label == "Tarjeta QR"
