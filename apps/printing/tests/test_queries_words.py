"""What the print queue and the printers say in words (PRINTING-F14): why a job is where it is and a device's last
error, in the reader's language."""

import datetime as dt

import pytest
from django.utils import timezone, translation

from apps.printing.models import Printer, PrintJob
from apps.printing.queries.words import DEVICE_ERRORS, device_error
from apps.printing.tests.conftest import HUB_DB, enqueue, printer, run


@pytest.mark.parametrize("code", DEVICE_ERRORS)
def test_each_code_the_app_sends_is_a_sentence_in_the_readers_language(code):
    """The app says what went wrong with a stable code; the system's words stay in the device's log."""
    with translation.override("en"):
        english = device_error(code)
    with translation.override("es"):
        spanish = device_error(code)
    assert code not in english and english.endswith(".") and spanish.endswith(".")
    assert spanish != english


def test_a_printer_that_does_not_answer_is_one_sentence_and_any_other_text_stays_as_it_came():
    assert device_error("printer_unreachable") == device_error("io_error")
    older_app = "impresora inalcanzable: Connection refused (os error 111)"
    assert [device_error(older_app), device_error("out of paper"), device_error("")] == [older_app, "out of paper", ""]


@HUB_DB
def test_a_printer_says_its_last_error_in_words():
    till = printer("Till")
    Printer.objects.filter(pk=till.id).update(last_error="print_outcome_unknown")
    with translation.override("es"):
        [row] = run("printing.printer.list").rows
    assert (row.last_error, row.last_error_text) == (
        "print_outcome_unknown",
        "La impresora se cortó a mitad del papel: mira si salió entero.",
    )


@HUB_DB
def test_a_job_says_why_it_is_where_it_is_in_the_readers_language():
    """The queue's «Detail»: who cancelled it and why, who sent it again, no answer, or its last error in words."""
    said = {
        "T-1": {"status": "cancelled", "cancelled_by": "Ana", "cancel_reason": "Twice"},
        "T-2": {"status": "failed", "retried_by": "Luis", "last_error": "printer_unreachable"},
        "T-3": {"status": "sent", "leased_until": timezone.now() - dt.timedelta(minutes=5), "last_error": "io_error"},
        "T-4": {"status": "failed", "last_error": "out of paper"},
        "T-5": {},
    }
    printer("Till")
    for reference, fields in said.items():
        PrintJob.objects.filter(pk=enqueue(source_ref=reference).job.id).update(**(fields or {"attempts": 0}))

    def details() -> list[str]:
        rows = {row.reference: row for row in run("printing.job.list").rows}
        return [rows[reference].detail for reference in said]

    assert details() == [
        "Cancelled by Ana · Reason: Twice",
        "Sent again by Luis · Last error: The printer does not answer. Check that it is on and connected.",
        "No answer from the device",
        "Last error: out of paper",
        "",
    ]
    with translation.override("es"):
        assert details()[:3] == [
            "Cancelado por Ana · Motivo: Twice",
            "Reenviado por Luis · Último error: La impresora no contesta. Comprueba que está encendida y conectada.",
            "El dispositivo no contestó",
        ]
