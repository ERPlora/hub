"""A table's QR card on the business's receipt printer, the assistant's: the table said as a person says it, its card
(what scanning does, the address of the table's page, the table and its zone) sent by the common QR piece, whose
refusals reach it as they are; a table without a QR has nothing to print."""

from dataclasses import replace

import pytest
from live.errors import Conflict, NotFound, PermissionDenied

from apps.printing.models import PrintJob
from base.tenancy.context import use_hub
from base.tests.qr_card_source import card_of, till

from .conftest import HUB_DB, B, ctx_for, make_table, make_zone, run

pytestmark = HUB_DB


def regenerate(table, ctx=None) -> str:
    return run("online_order.qr_code.regenerate", {"id": str(table.id)}, ctx).url


def refused(data: dict, ctx=None) -> Conflict:
    with pytest.raises(Conflict) as refusal:
        run("online_order.qr_code.print", data, ctx)
    return refusal.value


def test_the_table_s_card_goes_to_the_receipt_printer_and_the_answer_names_it():
    url = regenerate(table := make_table("4", make_zone("Terrace")))
    till()
    answer = run("online_order.qr_code.print", {"id": str(table.id)})
    [job] = PrintJob.objects.all()
    assert (answer.job_id, answer.printer) == (job.id, "Till")
    assert (job.document_type, job.usage, job.source_app) == ("qr_card", "receipt", "online_order")
    assert card_of(job) == {"title": "Table 4", "detail": "Terrace", "scan": "Scan to order", "qr_data": url}


def test_the_sheet_s_cards_sent_by_the_window_wait_in_the_queue_in_the_name_of_online_orders():
    for number in ("4", "7"):
        regenerate(make_table(number))
    till()
    answer = run("base.qr_card.print", {"source": "online_order.qr_code.cards"})
    jobs = list(PrintJob.objects.order_by("created_at"))
    assert [(job.source_app, job.document["title"]) for job in jobs] == [("online_order", "Table 4"), ("online_order", "Table 7")]
    assert sorted(answer.jobs) == sorted(job.id for job in jobs)


def test_the_card_speaks_the_language_of_whoever_prints_it_and_a_table_without_a_zone_has_no_detail():
    url = regenerate(table := make_table("7"))
    till()
    run("online_order.qr_code.print", {"id": str(table.id)}, replace(ctx_for(), language="es"))
    [job] = PrintJob.objects.all()
    assert card_of(job) == {"title": "Mesa 7", "scan": "Escanea para pedir", "qr_data": url}


def test_the_table_is_said_as_a_person_says_it():
    regenerate(make_table("4", make_zone("Terrace")))
    till()
    run("online_order.qr_code.print", {"table": "4"})
    assert PrintJob.objects.get().document["title"] == "Table 4"


def test_a_table_without_a_qr_has_nothing_to_print():
    table = make_table("4")
    till()
    refusal = refused({"id": str(table.id)})
    assert (refusal.code, refusal.status) == ("online_order.no_qr_code", 409)
    assert not PrintJob.objects.exists()


def test_without_a_receipt_printer_it_says_so_and_nothing_waits_in_the_queue():
    regenerate(table := make_table("4"))
    till("Kitchen", usage="kitchen")
    refusal = refused({"id": str(table.id)}, replace(ctx_for(), language="es"))
    assert (refusal.code, refusal.status) == ("base.no_receipt_printer", 409)
    assert str(refusal.message) == "No hay ninguna impresora de tiques: añade una en Impresión para imprimir el QR."
    assert not PrintJob.objects.exists()


def test_whoever_cannot_see_the_qr_codes_does_not_print_them():
    regenerate(table := make_table("4"))
    till()
    with pytest.raises(PermissionDenied):
        run("online_order.qr_code.print", {"id": str(table.id)}, ctx_for("hub_employee"))


def test_a_business_prints_only_its_own_tables(hub_b):
    regenerate(in_a := make_table("4"))
    with use_hub(hub_b):
        till(ctx=ctx_for(scope=B))
        with pytest.raises(NotFound):
            run("online_order.qr_code.print", {"id": str(in_a.id)}, ctx_for(scope=B))
        assert not PrintJob.objects.exists()
