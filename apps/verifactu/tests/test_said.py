"""The reads that find what a write of VeriFactu takes by the number a person said, as that write finds it: the record
to correct, cancel, send, reconcile or retry by its invoice's number (its latest record), and the invoice to seal by its
number. They answer only whoever may do one of those writes, and a number no record or invoice has is not found."""

import dataclasses

import pytest
from live.errors import NotFound, PermissionDenied
from live.operations import INTERNAL, get

from apps.verifactu.models.records import Record
from apps.verifactu.tests.conftest import HUB_DB, ctx_for, run

pytestmark = [HUB_DB, pytest.mark.usefixtures("offline")]

FIND_RECORD = "verifactu.record.find"
FIND_INVOICE = "verifactu.record.invoice"
NOBODY_S_NUMBER = "TICKET-2099-999999"


def sealed() -> Record:
    lines = [{"description": "Cut", "quantity": "1", "unit_price": 1000, "tax_rate": "21"}]
    invoice = run("invoice.invoice.create", {"series_code": "TICKET", "lines": lines})
    return Record.objects.get(invoice_id=invoice.id)


def only(*permissions: str):
    return dataclasses.replace(ctx_for(), permissions=frozenset({"base.view_home", *permissions}))


def answer(name: str, data: dict, ctx=None) -> dict:
    return run(name, data, ctx).model_dump(mode="json")


def test_a_record_said_by_its_invoice_number_is_the_latest_record_of_that_invoice(issuer):
    record = sealed()
    cancelled = run("verifactu.record.cancel", {"record_id": str(record.id), "reason": "Issued by error"}).record
    assert answer(FIND_RECORD, {"invoice_number": record.invoice_number}) == {
        "id": str(cancelled.id),
        "invoice_number": record.invoice_number,
    }


def test_a_record_said_by_its_id_is_that_record(issuer):
    record = sealed()
    assert answer(FIND_RECORD, {"record_id": str(record.id)})["id"] == str(record.id)


def test_a_number_no_record_has_is_not_found(issuer):
    sealed()
    with pytest.raises(NotFound):
        run(FIND_RECORD, {"invoice_number": NOBODY_S_NUMBER})


def test_an_invoice_said_by_its_number_is_that_invoice(issuer):
    record = sealed()
    assert answer(FIND_INVOICE, {"number": record.invoice_number}) == {
        "id": str(record.invoice_id),
        "number": record.invoice_number,
    }


def test_a_number_no_invoice_has_is_not_found(issuer):
    sealed()
    with pytest.raises(NotFound):
        run(FIND_INVOICE, {"number": NOBODY_S_NUMBER})


@pytest.mark.parametrize("permission", ["verifactu.correct_record", "verifactu.transmit_record"])
def test_whoever_may_do_a_write_on_a_record_hears_which_record_the_number_finds(issuer, permission):
    record = sealed()
    assert answer(FIND_RECORD, {"invoice_number": record.invoice_number}, only(permission))["id"] == str(record.id)


def test_whoever_may_only_view_records_hears_nothing_the_number_finds(issuer):
    record = sealed()
    with pytest.raises(PermissionDenied):
        run(FIND_RECORD, {"invoice_number": record.invoice_number}, only("verifactu.view_record"))


def test_only_whoever_may_seal_an_invoice_hears_which_invoice_the_number_finds(issuer):
    record = sealed()
    assert answer(FIND_INVOICE, {"number": record.invoice_number}, only("verifactu.add_record"))["id"] == str(
        record.invoice_id
    )
    with pytest.raises(PermissionDenied):
        run(FIND_INVOICE, {"number": record.invoice_number}, only("verifactu.view_record"))


def test_they_are_no_tool_of_the_assistant_and_have_no_route():
    for name in (FIND_RECORD, FIND_INVOICE):
        op = get(name)
        assert (op.kind, op.ai is INTERNAL, op.expose_api) == ("query", True, False), name
