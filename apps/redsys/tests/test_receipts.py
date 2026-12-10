"""The receipt of an online payment at the till (REDSYS-F07): it goes to the receipt printer, as the original while
nothing printed it and as «DUPLICATE» after; without a receipt printer, the device prints the sale's document and says
so. Whoever sees the online payments prints it, also when the sale is not theirs: «see everyone's sales» is added to
Sales' call alone."""

import pytest
from live.context import OperationContext
from live.errors import AppInactive, Conflict, NotFound, PermissionDenied
from live.models import OutboxEvent

from apps.printing.models import PrintJob
from apps.redsys.models import Payment
from apps.verifactu.models.records import Record
from apps.verifactu.queries import records as verifactu_records
from apps.verifactu.tests.conftest import ISSUER
from base.models import Membership
from base.permissions import access_for
from base.tenancy.context import use_hub

from .conftest import HUB_DB, A, make_payment, notice_of, notify, run, settings_saved, started

pytestmark = HUB_DB

TILL = {"name": "Till", "kind": "network", "address": "192.168.1.50", "usage": "receipt"}


@pytest.fixture
def ana(make_user) -> OperationContext:
    """An employee: she sees only the sales she charged, and none of the online payments' is hers."""
    user = make_user("ana", host=A.key, role=Membership.Role.EMPLOYEE)
    return OperationContext(scope=A, actor=user, permissions=access_for(user, A), language="es")


@pytest.fixture
def cashier(ana) -> OperationContext:
    """Whoever sees the online payments and nothing else: no sales, no invoices, no VeriFactu records."""
    return OperationContext(scope=A, actor=ana.actor, permissions=frozenset({"redsys.view_payment"}), language="es")


@pytest.fixture
def paid() -> Payment:
    """A payment charged while the business had no receipt printer: its receipt is left to print."""
    settings_saved(table_payments=True)
    run("invoice.issuer.update", ISSUER)
    payment, _order = started(1050)
    notify(notice_of(payment))
    payment.refresh_from_db()
    assert (payment.status, payment.receipt_pending) == ("paid", True)
    return payment


def printed(ctx: OperationContext | None = None, payment: Payment | None = None, **more):
    return run("redsys.payment.print_receipt", {"id": str(payment.id), **more}, ctx)


def receipts_printed() -> list[dict]:
    return list(OutboxEvent.objects.filter(name="redsys.payment.receipt_printed").values_list("payload", flat=True))


def test_the_first_print_is_the_original_and_the_payment_stops_waiting_for_it(paid, ana):
    run("printing.printer.create", TILL)
    answer = printed(ana, paid)
    assert (answer.queued, answer.printer) == (True, "Till")
    [job] = PrintJob.objects.filter(usage="receipt")
    assert job.document["duplicate"] is False
    paid.refresh_from_db()
    assert paid.receipt_pending is False
    assert receipts_printed() == [{"id": str(paid.id), "sale_id": str(paid.sale_id)}]


def test_the_next_prints_are_duplicates(paid, ana):
    run("printing.printer.create", TILL)
    printed(ana, paid)
    printed(ana, paid)
    assert [job.document["duplicate"] for job in PrintJob.objects.filter(usage="receipt").order_by("created_at")] == [
        False,
        True,
    ]


def test_the_added_permission_is_for_the_print_alone(paid, ana):
    run("printing.printer.create", TILL)
    printed(ana, paid)
    with pytest.raises(NotFound):
        run("sale.sale.get", {"sale_id": str(paid.sale_id)}, ana)


def test_whoever_sees_the_online_payments_and_no_sales_prints_it_and_reads_its_document(paid, cashier):
    run("printing.printer.create", TILL)
    assert run("redsys.payment.receipt", {"id": str(paid.id)}, cashier).sale.id == paid.sale_id
    assert printed(cashier, paid).queued


def test_without_a_receipt_printer_nothing_prints_and_it_is_still_to_print(paid, ana):
    with pytest.raises(Conflict) as refused:
        printed(ana, paid)
    assert refused.value.code == "sale.no_printer"
    paid.refresh_from_db()
    assert paid.receipt_pending is True
    assert receipts_printed() == []


def test_its_document_is_read_for_this_device_as_the_original_while_it_is_to_print(paid, ana):
    document = run("redsys.payment.receipt", {"id": str(paid.id)}, ana)
    assert (document.id, document.duplicate) == (paid.id, False)
    assert (document.sale.id, document.sale.total, document.letterhead.sale_id) == (paid.sale_id, 1050, paid.sale_id)


@pytest.mark.parametrize("who", ["ana", "cashier"])
def test_its_document_carries_the_qr_of_its_verifactu_record_for_whoever_prints_it(paid, who, request):
    """The device's paper carries the QR the receipt printer's does, also for the employee who sees neither the sale nor
    its invoice, and for whoever sees the online payments alone: the record is read for this call alone."""
    reader = request.getfixturevalue(who)
    document = run("redsys.payment.receipt", {"id": str(paid.id)}, reader)
    record = Record.objects.get(invoice_id=document.sale.invoice_id)
    assert (document.record.qr_url, document.record.csv) == (record.qr_url, record.csv)
    assert document.record.qr_url.startswith("https://prewww2.aeat.es/")
    assert document.record.qr_svg.startswith("data:image/svg+xml")
    if who == "cashier":
        with pytest.raises(PermissionDenied):
            run("verifactu.record.by_invoice", {"invoice_id": str(record.invoice_id)}, reader)


@pytest.mark.parametrize("who", ["ana", "cashier"])
def test_its_document_carries_the_receipt_footer_and_the_code_to_ask_for_the_full_invoice(paid, who, request):
    """The device's paper carries what the receipt printer's does under the QRs: the footer the business wrote in
    Sales' settings, and the ticket's code, whose QR the screen draws. Whoever sees the online payments alone, who
    cannot read Sales' settings, gets them too."""
    run("sale.settings.update", {"receipt_footer": "Thank you!\nSee you soon"})
    reader = request.getfixturevalue(who)
    document = run("redsys.payment.receipt", {"id": str(paid.id)}, reader)
    assert document.settings.receipt_footer == "Thank you!\nSee you soon"
    assert document.sale.receipt_code.startswith(f"{document.sale.number}-")
    if who == "cashier":
        with pytest.raises(PermissionDenied):
            run("sale.pos_settings.get", {}, reader)


def test_a_record_that_cannot_be_read_gives_no_document_and_nothing_prints(paid, ana, monkeypatch):
    def unreadable(ctx, invoice_id):
        raise NotFound("That invoice does not exist.", code="invoice.not_found")

    monkeypatch.setattr(verifactu_records, "readable_invoice", unreadable)
    with pytest.raises(Conflict) as refused:
        run("redsys.payment.receipt", {"id": str(paid.id)}, ana)
    assert refused.value.code == "sale.record_unreadable"
    paid.refresh_from_db()
    assert paid.receipt_pending is True


def test_without_verifactu_its_document_has_no_qr(paid, ana, monkeypatch):
    def off(ctx, invoice_id):
        raise AppInactive("VeriFactu is off.")

    monkeypatch.setattr(verifactu_records, "readable_invoice", off)
    document = run("redsys.payment.receipt", {"id": str(paid.id)}, ana)
    assert (document.sale.id, document.record) == (paid.sale_id, None)


def test_what_this_device_printed_is_noted_without_the_printer_and_its_next_document_is_a_duplicate(paid, ana):
    run("printing.printer.create", TILL)
    answer = printed(ana, paid, on_device=True)
    assert (answer.queued, answer.printer) == (False, None)
    assert not PrintJob.objects.filter(usage="receipt").exists()
    assert receipts_printed() == [{"id": str(paid.id), "sale_id": str(paid.sale_id)}]
    assert run("redsys.payment.receipt", {"id": str(paid.id)}, ana).duplicate is True


@pytest.mark.parametrize("name", ["redsys.payment.receipt", "redsys.payment.print_receipt"])
def test_a_payment_without_a_sale_has_no_receipt(name):
    payment = make_payment()
    with pytest.raises(Conflict) as refused:
        run(name, {"id": str(payment.id)})
    assert refused.value.code == "redsys.no_sale"


@pytest.mark.parametrize("name", ["redsys.payment.receipt", "redsys.payment.print_receipt"])
def test_a_payment_of_another_business_is_not_found_here(name, hub_b):
    with use_hub(hub_b):
        theirs = make_payment(status=Payment.Status.PAID, receipt_pending=True)
    with pytest.raises(NotFound) as refused:
        run(name, {"id": str(theirs.id)})
    assert refused.value.code == "redsys.payment_not_found"
