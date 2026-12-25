"""The kitchen's sheet (KITCHEN-F08): a dish sold by measure goes to paper with its unit, so the printer writes
«0.35 kg Prawns» and never a bare «0.35x»; a dish sold by units goes as before, and the printer writes «2x».

The whole sheet is in the business's language, whoever sends, reprints or cancels it: the cooks read it, and the
device's printer writes its own words («KITCHEN», «Waiter») in the sheet's ``locale``."""

import pytest
from django.utils import translation
from live.errors import Conflict

from apps.kitchen.models.tickets import Ticket
from apps.printing.models import Printer, PrintJob
from apps.printing.tests.conftest import reaches
from apps.table.tests.conftest import make_table, make_zone
from base.models import Hub
from base.tests.actors import RUN

from .conftest import HUB_DB, HUB_DB_COMMITTED, A, add_line, ctx_for, make_station, open_check, route_product, run, sent_round

pytestmark = HUB_DB


def test_a_dish_sold_by_measure_goes_to_paper_with_its_unit_and_one_by_units_without(product, printers):
    order = open_check("Table 4")
    add_line(order.id, product("Prawns", "PRW", 2400, unit="kg"), "0.350")
    add_line(order.id, product("Burger"), "2")

    run("kitchen.ticket.send", {"order_id": str(order.id)})

    (sheet,) = PrintJob.objects.filter(document_type="kitchen_order")
    assert sheet.document["items"] == [
        {"name": "Prawns", "quantity": 0.35, "unit": "kg"},
        {"name": "Burger", "quantity": 2.0},
    ]


def test_the_sheet_of_a_round_no_person_sent_names_no_waiter(product, printers):
    """An automation sends the round: the mark it signs with (``flow_run:…``) is nobody's name on the paper."""
    order = open_check("Table 4")
    add_line(order.id, product("Burger"), "2")

    run("kitchen.ticket.send", {"order_id": str(order.id)}, ctx_for(actor=f"flow_run:{RUN}"))

    (sheet,) = PrintJob.objects.filter(document_type="kitchen_order")
    assert sheet.document["waiter"] == ""


def by_a_person_in(language: str, name: str, data: dict):
    """``name`` run as the request of a person with the Hub in ``language``, which the request leaves active."""
    with translation.override(language):
        return run(name, data, ctx_for(actor="ana", language=language))


def sheets() -> list[dict]:
    return [job.document for job in PrintJob.objects.filter(document_type="kitchen_order").order_by("created_at", "id")]


def header(sheet: dict) -> tuple:
    return sheet["locale"], sheet["label"], sheet["priority"], sheet["allergy"]


@pytest.mark.parametrize(
    ("business", "person", "said"),
    [
        ("en", "es", ("en", "Dine in", "!! URGENT !!", "!! ALLERGY !!")),
        ("es", "en", ("es", "En sala", "!! URGENTE !!", "!! ALERGIA !!")),
    ],
)
def test_the_sheet_and_its_copy_are_in_the_businesss_language_whoever_sends_them(
    product, printers, business, person, said
):
    Hub.objects.filter(slug=A.key).update(language=business)
    order = open_check()
    line = add_line(order.id, product("Croquettes", "CRO", 900)).lines[-1]
    run("sale.order.set_line_allergy", {"order_id": str(order.id), "line_id": str(line.id), "allergy": ["sesame"]})

    ticket = by_a_person_in(person, "kitchen.ticket.send", {"order_id": str(order.id), "priority": "rush"})
    by_a_person_in(person, "kitchen.ticket.reprint", {"ticket_id": str(ticket.id)})

    first, copy = sheets()
    assert header(first) == said
    assert (header(copy), copy["duplicate"]) == (said, True)


@pytest.mark.parametrize(
    ("business", "person", "said"),
    [("en", "es", ("en", "CANCELLED · Dine in")), ("es", "en", ("es", "ANULADA · En sala"))],
)
def test_the_void_slip_of_a_cancelled_round_is_in_the_businesss_language(product, printers, business, person, said):
    Hub.objects.filter(slug=A.key).update(language=business)
    order = open_check()
    add_line(order.id, product("Croquettes", "CRO", 900))
    ticket = by_a_person_in(person, "kitchen.ticket.send", {"order_id": str(order.id)})

    by_a_person_in(person, "kitchen.ticket.cancel", {"ticket_id": str(ticket.id)})

    slip = sheets()[-1]
    assert (slip["locale"], slip["label"]) == said



@HUB_DB_COMMITTED
@pytest.mark.parametrize(
    ("business", "person", "said"),
    [("en", "es", ("en", "VOIDED DISH · Dine in")), ("es", "en", ("es", "PLATO ANULADO · En sala"))],
)
def test_the_slip_of_a_dish_voided_in_the_till_is_in_the_businesss_language(
    relay, product, printers, business, person, said
):
    """The till's void reaches the kitchen through the relay: the worker prints the slip, in nobody's language."""
    Hub.objects.filter(slug=A.key).update(language=business)
    order = open_check()
    line = add_line(order.id, product("Croquettes", "CRO", 900)).lines[-1]
    by_a_person_in(person, "kitchen.ticket.send", {"order_id": str(order.id)})
    void = {"order_id": str(order.id), "line_id": str(line.id), "reason": "Wrong"}
    by_a_person_in(person, "sale.order.void_line", void)

    relay()

    slip = sheets()[-1]
    assert (slip["locale"], slip["label"]) == said


def test_a_tables_round_says_the_table_in_the_businesss_language_whoever_seated_it(product, printers):
    """Tables titles the check; the round's sheet copies it, so a table seated in English still reads «Mesa 5»."""
    Hub.objects.filter(slug=A.key).update(language="es")
    table = make_table("5", zone=make_zone())
    session = by_a_person_in("en", "table.session.open", {"table_id": str(table.id)})
    add_line(session.order_id, product("Croquettes", "CRO", 900))

    by_a_person_in("es", "kitchen.ticket.send", {"order_id": str(session.order_id)})

    (sheet,) = sheets()
    assert (sheet["locale"], sheet["table"]) == ("es", "Mesa 5")



def kitchen_and_bar():
    return Printer.objects.get(usage="kitchen"), Printer.objects.get(usage="bar")


def test_a_reprint_says_the_printer_and_whether_its_sheet_waits_for_a_device(product, printers):
    """KITCHEN-F09: «Sent to Kitchen.» only while a device prints the kitchen's printer; before, that the copy waits."""
    _, ticket = sent_round(product, "Burger")
    waiting = run("kitchen.ticket.reprint", {"ticket_id": str(ticket.id)})
    assert (waiting.printer, waiting.waits_for_device) == ("Kitchen", True)
    reaches(kitchen_and_bar()[0])
    printed = run("kitchen.ticket.reprint", {"ticket_id": str(ticket.id)})
    assert (printed.printer, printed.waits_for_device, printed.number) == ("Kitchen", False, ticket.number)


def test_reprinting_a_cancelled_ticket_says_it_is_cancelled_and_prints_nothing(product, printers):
    """KITCHEN-F09: its sheet went to paper and its stations print, so «screen only» would send the cook to check them."""
    _, ticket = sent_round(product, "Burger")
    run("kitchen.ticket.cancel", {"ticket_id": str(ticket.id)})
    queued = PrintJob.objects.count()

    with pytest.raises(Conflict) as refused:
        run("kitchen.ticket.reprint", {"ticket_id": str(ticket.id)})

    assert (refused.value.code, str(refused.value)) == (
        "kitchen.ticket_cancelled",
        "That ticket is cancelled: there is nothing to reprint.",
    )
    assert PrintJob.objects.count() == queued
    assert Ticket.objects.get(pk=ticket.id).reprint_count == 0


def test_a_reprint_to_two_printers_names_the_one_that_waits(product, printers):
    """A copy for the kitchen's printer and the bar's says which one waits, so the screen speaks of that one."""
    beer = product("Beer")
    route_product(beer.id, make_station("Bar", printer_usage="bar"))
    order = open_check("Table 4")
    add_line(order.id, product("Burger"))
    add_line(order.id, beer)
    ticket = run("kitchen.ticket.send", {"order_id": str(order.id)})
    kitchen, bar = kitchen_and_bar()
    reaches(kitchen)
    out = run("kitchen.ticket.reprint", {"ticket_id": str(ticket.id)})
    assert (out.printer, out.waits_for_device) == ("Bar", True)
    reaches(bar, name="Bar device")
    out = run("kitchen.ticket.reprint", {"ticket_id": str(ticket.id)})
    assert (out.printer, out.waits_for_device) == ("Kitchen, Bar", False)
