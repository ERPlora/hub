"""The bill and the receipt at the main till (PRINTING-F26; SALE-F21, F29): with Printing's «Devices without their own
printer can print the bill and the receipt» off, a waiter's phone charges as always, but its receipt does not come
out, and a reprint or a bill it asks for fails with Printing's own code, so the screen says why instead of printing
its own paper. The till set up with its own receipt printer prints as always."""

import pytest

from apps.printing.models import PrintJob
from apps.sale.models.orders import Order
from apps.sale.models.sales import Sale
from apps.sale.tests.conftest import HUB_DB, run
from apps.sale.tests.test_integration_printing import CASH, at_the_till, bar, charge, issuer, jobs, not_printed, open_check, till

pytestmark = HUB_DB

#: The fixtures of the printing integration tests: the bar's catalogue, its issuer and its receipt printer.
__all__ = ["bar", "issuer", "till"]

PHONE = "waiter-phone"
REFUSED = "printing.main_device_only"


@pytest.fixture
def main_till(bar, till):
    """The bar's till, set up with «Till»; receipts and bills are left to it."""
    run("printing.device.register", {"name": "Bar", "printers": [str(till.id)]}, at_the_till("bar-till"))
    run("printing.settings.update", {"any_device_prints_receipts": False, "open_drawer_on_sale": True})
    return till


def test_a_phone_charges_as_always_and_its_receipt_does_not_come_out(main_till):
    out = charge("sale-phone-1", payments=CASH, ctx=at_the_till(PHONE, "hub_employee"))
    assert Sale.objects.filter(pk=out.id).exists()
    assert (out.printed.queued, out.printed.job_id) == (False, None)
    assert not PrintJob.objects.exists()


def test_a_phone_asking_for_a_reprint_or_a_bill_is_told_they_print_at_the_main_till(main_till):
    sale = {"sale_id": str(charge("sale-phone-2").id)}
    assert not_printed("sale.sale.print", sale, at_the_till(PHONE, "hub_employee")) == REFUSED
    order = open_check()
    assert not_printed("sale.order.print_bill", {"order_id": str(order.id)}, at_the_till(PHONE, "hub_employee")) == REFUSED
    assert Order.objects.get(pk=order.id).bill_printed_at is None


def test_the_main_till_charges_reprints_and_prints_the_bill_as_always(main_till):
    at_the_bar = at_the_till("bar-till", "hub_employee")
    out = charge("sale-bar-1", payments=CASH, ctx=at_the_bar)
    assert out.printed.printer == "Till"
    assert run("sale.sale.print", {"sale_id": str(out.id)}, at_the_bar).printer == "Till"
    assert run("sale.order.print_bill", {"order_id": str(open_check().id)}, at_the_bar).printer == "Till"
    assert len(jobs()) == 3
