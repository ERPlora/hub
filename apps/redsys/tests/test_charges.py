"""What charging an online payment does in Sales (REDSYS-F05): the charge of any check, with «Online payment» — the
fiscal document Invoicing issues, whose VeriFactu record is for the AEAT's test environment and never production's,
the receipt to the printer and, first, what the kitchen had not got yet. The permissions it needs are added to that
call alone: Redsys declares none of them."""

import socket
from urllib.parse import urlsplit

import pytest
from django.apps import apps
from live.meta import declared_permissions

from apps.printing.models import PrintJob
from apps.redsys.models import Payment
from apps.sale.models.orders import OrderLine
from apps.sale.models.sales import Sale
from apps.sale.queries.payment_methods import TAKE_ONLINE_PAYMENT
from apps.verifactu.models.records import Record
from apps.verifactu.tests.conftest import ISSUER

from .conftest import HUB_DB, notice_of, notify, paying, run, settings_saved, started

pytestmark = HUB_DB


@pytest.fixture
def connections_opened(monkeypatch) -> list:
    """Where every connection Python opens during the test goes, measured where it is opened (the database's, opened
    by its own library, is not one of them)."""
    opened = []
    connect = socket.socket.connect

    def measured(self, address):
        opened.append(address)
        return connect(self, address)

    monkeypatch.setattr(socket.socket, "connect", measured)
    return opened


@pytest.fixture(autouse=True)
def table_payments():
    settings_saved(table_payments=True)


def test_its_fiscal_document_is_issued_and_goes_to_the_aeat_test_environment_only(connections_opened):
    run("invoice.issuer.update", ISSUER)
    payment, _order = started(1050, 1500)
    notify(notice_of(payment))
    sale = Sale.objects.get()
    assert (sale.invoice_status, sale.invoice_type) == ("issued", "F2")
    record = Record.objects.get(invoice_id=sale.invoice_id)
    assert record.environment == "testing", "an online payment's record would go to the AEAT's production"
    assert urlsplit(record.qr_url).netloc == "prewww2.aeat.es"
    # The record leaves later, from VeriFactu's own queue: the notice opens no connection to anybody.
    assert connections_opened == []


def test_what_the_kitchen_had_not_got_goes_to_it_before_the_charge():
    run("inventory.product.create", {"name": "Home-made flan", "sku": "FLAN", "price": 450, "tax_category_key": "restaurant.food"})
    order = run("sale.order.open", {"label": "Mesa 4", "lines": [{"product": "FLAN"}, {"product": "FLAN"}]})
    notify(notice_of(paying(order)))
    tickets = run("kitchen.ticket.by_order", {"order_id": str(order.id)}).tickets
    assert [sorted(item.name for item in ticket.items) for ticket in tickets] == [["Home-made flan", "Home-made flan"]]
    assert not OrderLine.objects.filter(order_id=order.id, fired_at__isnull=True).exists()
    assert Payment.objects.get().status == "paid"


def test_its_receipt_goes_to_the_receipt_printer_and_is_not_left_to_print():
    run("invoice.issuer.update", ISSUER)
    run("printing.printer.create", {"name": "Till", "kind": "network", "address": "192.168.1.50", "usage": "receipt"})
    payment, _order = started(1050)
    notify(notice_of(payment))
    sale = Sale.objects.get()
    assert PrintJob.objects.filter(job_key=f"sale-{sale.id}-receipt", usage="receipt").exists()
    assert (Payment.objects.get().sale_id, Payment.objects.get().receipt_pending) == (sale.id, False)


def test_redsys_declares_none_of_the_charge_s_permissions():
    assert TAKE_ONLINE_PAYMENT not in declared_permissions()
    assert set(apps.get_app_config("redsys").permissions) == {
        "redsys.view_payment", "redsys.change_payment", "redsys.manage_settings", "redsys.pay", "redsys.notify",
    }  # fmt: skip
