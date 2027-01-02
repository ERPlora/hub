"""A write of VeriFactu that takes a record, or the invoice to seal, by the number a person said shows on its card the one
it found, never only those words: «anula el registro de TICKET-2026-000001» reads that invoice's latest record. The
card reads it as the write will find it, and the write checks it with that same read before any card: a number no
record or invoice has draws no card, and the model hears it is not there; and the yes holds only for what the card
showed (VERIFACTU-F22, VERIFACTU-F24, VERIFACTU-F25, VERIFACTU-F27, VERIFACTU-F30, BASE-F97). Nothing is sent to
the AEAT."""



import pytest
from live.operations import get

from apps.verifactu.models.records import Record
from apps.verifactu.tests.conftest import HUB_DB, ctx_for, run
from base import cards

pytestmark = [HUB_DB, pytest.mark.usefixtures("offline")]

NOBODY_S_NUMBER = "TICKET-2099-999999"

#: Each write that takes a record by its invoice's number, with the rest of what it needs and the permission it asks for.
ON_A_RECORD = [
    ("verifactu.contingency.retry", {}, "verifactu.transmit_record"),
    ("verifactu.record.cancel", {"reason": "Issued by error"}, "verifactu.correct_record"),
    ("verifactu.record.correct", {}, "verifactu.correct_record"),
    ("verifactu.record.reconcile", {}, "verifactu.transmit_record"),
    ("verifactu.record.transmit", {}, "verifactu.transmit_record"),
]
IDS = [write for write, _, _ in ON_A_RECORD]


def sealed() -> Record:
    lines = [{"description": "Cut", "quantity": "1", "unit_price": 1000, "tax_rate": "21"}]
    invoice = run("invoice.invoice.create", {"series_code": "TICKET", "lines": lines})
    return Record.objects.get(invoice_id=invoice.id)


def card_of(write: str, arguments: dict, language: str) -> dict:
    card = cards.card(get(write), arguments, language, ctx_for(language=language))
    return {field["name"]: field["value"] for field in card["fields"]}


@pytest.mark.parametrize("language", ["es", "en"])
@pytest.mark.parametrize(("write", "more", "permission"), ON_A_RECORD, ids=IDS)
def test_a_record_said_by_its_invoice_number_is_shown_by_that_number(issuer, write, more, permission, language):
    """Also once the invoice has a cancellation sealed after its registration."""
    record = sealed()
    run("verifactu.record.cancel", {"record_id": str(record.id), "reason": "Issued by error"})
    said = card_of(write, {"invoice_number": record.invoice_number, **more}, language)
    assert said.get("invoice_number") == record.invoice_number


@pytest.mark.parametrize("language", ["es", "en"])
def test_an_invoice_said_by_its_number_is_shown_as_the_invoice_sealing_finds(issuer, language):
    record = sealed()
    said = card_of("verifactu.record.create", {"number": record.invoice_number}, language)
    assert said.get("number") == record.invoice_number


def test_the_number_beside_the_id_the_write_takes_is_neither_read_nor_shown():
    """The write takes the record by its id, or the invoice by its id, when one comes: the card leaves the number
    unread, as the write does."""
    marked = {
        (write, datum): set(field.json_schema_extra["refers"].get("unless", ()))
        for write in [*IDS, "verifactu.record.create"]
        for datum, field in get(write).input.model_fields.items()
        if isinstance(field.json_schema_extra, dict) and field.json_schema_extra.get("refers", {}).get("as_said")
    }
    assert marked == {
        **{(write, "invoice_number"): {"record_id"} for write in IDS},
        ("verifactu.record.create", "number"): {"invoice_id"},
    }
