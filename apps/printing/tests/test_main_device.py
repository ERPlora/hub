"""The bill and the receipt at the main till only (PRINTING-F26): with «Devices without their own printer can print the
bill and the receipt» off, a device that is not set up with an active receipt printer of its own is refused the bill,
the receipt and the invoice on receipt paper. The kitchen order and every other paper go as before, and the till set up
with its own receipt printer prints as always. On, which is how it starts, nothing changes."""

import dataclasses

import pytest
from live.errors import Conflict

from apps.printing.models import PrintJob
from apps.printing.tests.conftest import B, HUB_DB, RECEIPT, ctx_for, printer, run
from apps.printing.tests.test_job_printer import BAR_ID, LAPTOP_ID, queue_on
from apps.printing.tests.test_services import EMPLOYEE, ITEM, on_device, register
from base.tenancy.context import use_hub

pytestmark = HUB_DB

BILL = {"customer_name": "Table 4", "items": [ITEM], "total": 3.0}
INVOICE = {
    "vat_number": "B12345678",
    "receipt_id": "F-2026-1",
    "customer_name": "Acme SL",
    "customer_tax_id": "B87654321",
    "tax_breakdown": [{"rate": 21, "base": 100.0, "tax": 21.0}],
    "items": [ITEM],
}
CUSTOMER_PAPER = [("receipt", RECEIPT), ("prebill", BILL), ("invoice", INVOICE)]
REFUSED = "printing.main_device_only"


@pytest.fixture
def main_till():
    """The bar's till reaches «Till» and the kitchen; nobody set up the waiter's phone (``LAPTOP_ID``)."""
    till = printer("Till", address="10.0.0.1")
    kitchen = printer("Kitchen", usage="kitchen", address="10.0.0.3")
    register(till, kitchen, device=BAR_ID, name="Bar")
    return till


def only_the_main_till(**more):
    run("printing.settings.update", {"any_device_prints_receipts": False, **more})


def may_print_receipts(device: str | None) -> bool:
    return run("printing.device.can_print_receipts", {}, ctx=on_device(device, EMPLOYEE)).allowed


def test_the_setting_starts_on_and_saves_like_the_others():
    assert run("printing.settings.get").any_device_prints_receipts is True
    assert run("printing.settings.update", {"any_device_prints_receipts": False}).any_device_prints_receipts is False
    assert run("printing.settings.get").any_device_prints_receipts is False


@pytest.mark.parametrize(("document_type", "document"), CUSTOMER_PAPER)
def test_on_a_phone_prints_the_bill_and_the_receipt_on_the_business_printer(main_till, document_type, document):
    assert queue_on(LAPTOP_ID, document_type, document).printer_name == "Till"


@pytest.mark.parametrize("device", [LAPTOP_ID, None])
@pytest.mark.parametrize(("document_type", "document"), CUSTOMER_PAPER)
def test_off_a_device_without_a_receipt_printer_of_its_own_is_refused_the_bill_and_the_receipt(
    main_till, device, document_type, document
):
    only_the_main_till()
    with pytest.raises(Conflict) as refused:
        queue_on(device, document_type, document)
    assert refused.value.code == REFUSED
    assert not PrintJob.objects.exists()


def test_off_naming_the_till_printer_from_a_phone_is_refused_too(main_till):
    only_the_main_till()
    with pytest.raises(Conflict) as refused:
        queue_on(LAPTOP_ID, printer="Till")
    assert refused.value.code == REFUSED


def test_off_a_charge_on_a_phone_queues_neither_its_receipt_nor_the_drawer(main_till):
    only_the_main_till(open_drawer_on_sale=True)
    with pytest.raises(Conflict):
        queue_on(LAPTOP_ID, automatic=True, open_drawer=True, source_ref="T-1")
    run("printing.settings.update", {"print_receipt_on_sale": False})
    with pytest.raises(Conflict):
        queue_on(LAPTOP_ID, automatic=True, open_drawer=True, source_ref="T-2")
    assert not PrintJob.objects.exists()


@pytest.mark.parametrize(("document_type", "document"), CUSTOMER_PAPER)
def test_off_the_main_till_prints_the_bill_and_the_receipt_as_always(main_till, document_type, document):
    only_the_main_till()
    assert queue_on(BAR_ID, document_type, document).printer_name == "Till"


def test_off_the_kitchen_order_and_the_other_papers_still_go_from_any_device(main_till):
    printer("Office", kind="system", address="")
    only_the_main_till()
    assert queue_on(LAPTOP_ID, "kitchen_order", {"items": [ITEM]}).printer_name == "Kitchen"
    assert queue_on(LAPTOP_ID, "cash_session_report", {"title": "Z report", "session": "S-1"}).printer_name == "Till"
    a4 = queue_on(LAPTOP_ID, "invoice", {}, format="a4", html="<p>Invoice</p>")
    assert a4.printer_name == "Office"


def test_off_a_till_whose_receipt_printer_is_inactive_is_refused_like_any_other_device(main_till):
    only_the_main_till()
    run("printing.printer.update", {"printer_id": str(main_till.id), "is_active": False})
    printer("Till 2", address="10.0.0.2")
    with pytest.raises(Conflict) as refused:
        queue_on(BAR_ID)
    assert refused.value.code == REFUSED


def test_the_device_reads_whether_it_may_print_the_bill_and_the_receipt(main_till):
    assert (may_print_receipts(LAPTOP_ID), may_print_receipts(BAR_ID), may_print_receipts(None)) == (True, True, True)
    only_the_main_till()
    assert (may_print_receipts(LAPTOP_ID), may_print_receipts(BAR_ID), may_print_receipts(None)) == (False, True, False)


def test_the_setting_of_one_business_never_stops_another(main_till, hub_b):
    only_the_main_till()
    with use_hub(hub_b):
        run("printing.printer.create", {"name": "Till", "kind": "network", "address": "10.0.0.1", "usage": "receipt"}, ctx_for(scope=B))
        data = {"document_type": "receipt", "document": RECEIPT}
        queued = run("printing.job.create", data, ctx=dataclasses.replace(on_device(LAPTOP_ID, EMPLOYEE), scope=B))
    assert queued.job.printer_name == "Till"
