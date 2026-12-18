"""A write of VeriFactu that takes a record, or the invoice to seal, by the number a person said shows on its card the one
it found, never only those words: «anula el registro de TICKET-2026-000001» reads that invoice's latest record. The
card reads it as the write will find it, and the write checks it with that same read before any card: a number no
record or invoice has draws no card, and the model hears it is not there; and the yes holds only for what the card
showed (VERIFACTU-F22, VERIFACTU-F24, VERIFACTU-F25, VERIFACTU-F27, VERIFACTU-F30, BASE-F97). Nothing is sent to
the AEAT."""

import dataclasses

import pytest
from live.operations import get

from apps.verifactu.models.records import Record
from apps.verifactu.tests.conftest import HUB_DB, ctx_for, run
from base import assistant
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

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


def card_of(write: str, arguments: dict, language: str, found: list) -> dict:
    card = assistant.cards.card(get(write), arguments, language, ctx_for(language=language), found=found)
    return {field["name"]: field["value"] for field in card["fields"]}


@pytest.mark.parametrize("language", ["es", "en"])
@pytest.mark.parametrize(("write", "more", "permission"), ON_A_RECORD, ids=IDS)
def test_a_record_said_by_its_invoice_number_is_shown_as_the_record_the_write_finds(
    issuer, write, more, permission, language
):
    """The number finds that invoice's latest record: a cancellation sealed after its registration, here."""
    record = sealed()
    latest = run("verifactu.record.cancel", {"record_id": str(record.id), "reason": "Issued by error"}).record
    found = []
    said = card_of(write, {"invoice_number": record.invoice_number, **more}, language, found)
    assert (said.get("invoice_number"), str(latest.id) in found) == (record.invoice_number, True)


@pytest.mark.parametrize("language", ["es", "en"])
def test_an_invoice_said_by_its_number_is_shown_as_the_invoice_sealing_finds(issuer, language):
    record = sealed()
    found = []
    said = card_of("verifactu.record.create", {"number": record.invoice_number}, language, found)
    assert (said.get("number"), str(record.invoice_id) in found) == (record.invoice_number, True)


@pytest.mark.parametrize(("write", "more", "permission"), ON_A_RECORD, ids=IDS)
def test_a_number_no_record_has_draws_no_card_and_the_model_hears_it(issuer, write, more, permission):
    sealed()
    plan = turn_as(ctx_for(language="es"), call(write, {"invoice_number": NOBODY_S_NUMBER, **more}))
    no_card_but_the_model_hears(plan, "not_found")


def test_a_number_no_invoice_has_draws_no_card_to_seal_and_the_model_hears_it(issuer):
    sealed()
    plan = turn_as(ctx_for(language="es"), call("verifactu.record.create", {"number": NOBODY_S_NUMBER}))
    no_card_but_the_model_hears(plan, "not_found")


@pytest.mark.parametrize(
    ("write", "more", "permission"),
    [*ON_A_RECORD, ("verifactu.record.create", {}, "verifactu.add_record")],
    ids=[*IDS, "verifactu.record.create"],
)
def test_whoever_has_only_the_permission_of_the_write_gets_its_card(issuer, write, more, permission):
    """What checks the number asks for no more than the write does: not even viewing the records."""
    record = sealed()
    datum = "number" if write == "verifactu.record.create" else "invoice_number"
    person = dataclasses.replace(ctx_for(language="es"), permissions=frozenset({"base.view_home", permission}))
    plan = turn_as(person, call(write, {datum: record.invoice_number, **more}))
    assert (plan["confirm"] or {}).get("operation") == write, plan["executed"]


def test_the_yes_retries_nothing_when_a_newer_record_of_the_invoice_comes_before_it(issuer):
    """The card of retrying the record of TICKET-…-000001 found its registration; before the yes, that registration is
    cancelled, and the number now finds the cancellation: nothing is retried, and the card is drawn again."""
    record = sealed()
    before = Record.objects.filter(pk=record.pk).values("next_attempt_at", "updated_at").get()
    done = yes_to_its_card(
        ctx_for(language="es"),
        "verifactu.contingency.retry",
        {"invoice_number": record.invoice_number},
        meanwhile=lambda: run("verifactu.record.cancel", {"record_id": str(record.id), "reason": "Issued by error"}),
    )
    assert (done["executed"], (done["confirm"] or {}).get("operation")) == ([], "verifactu.contingency.retry")
    assert Record.objects.filter(pk=record.pk).values("next_attempt_at", "updated_at").get() == before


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
