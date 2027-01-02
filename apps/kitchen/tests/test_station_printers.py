"""A station's given printer is one the business has (KITCHEN-F01, F02): an active printer of Printing that prints
receipt paper, chosen by its name. The dialog offers them, the station keeps the name as Printing writes it, and a name
the business does not have is refused under its field, with the ones it has, before the assistant's card too. Kitchen
does not require Printing: while Printing is off nothing can be checked and the name stays as given.
"""

import pytest
from live.errors import InvalidPayload
from live.operations import get

from apps.kitchen.models.stations import Station
from apps.printing.models import PrintJob
from base import activation
from base.tenancy.context import use_hub

from .conftest import HUB_DB, B, add_line, ctx_for, make_station, open_check, route_product, run
from base.tests.assistant_context import before_its_card

pytestmark = HUB_DB

UNKNOWN = "kitchen.station_printer_unknown"


def add_printer(name: str, *, usage: str = "kitchen", kind: str = "network", is_active: bool = True, ctx=None):
    address = "" if kind == "system" else f"10.0.0.{len(name)}"
    data = {"name": name, "kind": kind, "address": address, "usage": usage, "is_active": is_active}
    run("printing.printer.create", data, ctx)


@pytest.fixture
def business_printers(in_business_a):
    """A kitchen printer and a bar printer the business uses, one switched off and its A4 office printer."""
    add_printer("Cocina 2")
    add_printer("Barra", usage="bar")
    add_printer("Vieja", is_active=False)
    add_printer("Oficina", usage="receipt", kind="system")


def offered(ctx=None) -> list[str]:
    return run("kitchen.station.printers", {}, ctx).names


def refusal(name: str, data: dict, ctx=None) -> InvalidPayload:
    with pytest.raises(InvalidPayload) as refused:
        run(name, data, ctx)
    return refused.value


def test_the_dialog_offers_the_active_printers_of_receipt_paper_by_name(business_printers):
    assert offered() == ["Barra", "Cocina 2"]


def test_a_printer_the_business_does_not_have_is_refused_under_its_field_with_the_ones_it_has(business_printers):
    refused = refusal("kitchen.station.create", {"name": "Parrilla", "destination": "printer", "printer_name": "Kitchen"})

    assert refused.code == UNKNOWN
    assert set(refused.fields) == {"printer_name"}
    assert "Barra" in refused.fields["printer_name"] and "Cocina 2" in refused.fields["printer_name"]
    assert not Station.objects.exists()


@pytest.mark.parametrize("name", ["Vieja", "Oficina"])
def test_an_inactive_printer_or_the_a4_one_is_no_printer_for_a_station(business_printers, name):
    assert refusal("kitchen.station.create", {"name": "Parrilla", "printer_name": name}).code == UNKNOWN


def test_a_printer_of_the_business_is_kept_as_printing_writes_its_name(business_printers):
    station = run("kitchen.station.create", {"name": "Parrilla", "printer_name": " cocina 2 "})

    assert station.printer_name == "Cocina 2"


def test_editing_checks_the_printer_given_and_empty_goes_back_to_the_printer_of_its_function(business_printers):
    station = run("kitchen.station.create", {"name": "Parrilla", "printer_name": "Barra"})

    refused = refusal("kitchen.station.update", {"station_id": str(station.id), "printer_name": "Kitchen"})

    assert (refused.code, set(refused.fields)) == (UNKNOWN, {"printer_name"})
    assert Station.objects.get().printer_name == "Barra"
    assert run("kitchen.station.update", {"station_id": str(station.id), "printer_name": ""}).printer_name == ""


def test_a_change_that_does_not_name_the_printer_saves_whatever_printer_the_station_had(business_printers):
    station = make_station("Parrilla", printer_name="Kitchen")

    edited = run("kitchen.station.update", {"station_id": str(station.id), "color": "#1971C2"})

    assert (edited.color, edited.printer_name) == ("#1971C2", "Kitchen")


def test_with_printing_on_and_no_active_printer_a_given_printer_is_refused(in_business_a):
    refused = refusal("kitchen.station.create", {"name": "Parrilla", "printer_name": "Kitchen"})

    assert (refused.code, set(refused.fields)) == (UNKNOWN, {"printer_name"})
    assert offered() == []


def test_without_printing_nothing_is_offered_and_the_name_stays_as_given(in_business_a, monkeypatch):
    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"printing"}))

    assert offered() == []
    assert run("kitchen.station.create", {"name": "Parrilla", "printer_name": "Kitchen"}).printer_name == "Kitchen"


def test_a_manager_without_printings_permissions_chooses_and_saves_a_printer(business_printers):
    manager = ctx_for(permissions={"kitchen.manage_station"})

    assert offered(manager) == ["Barra", "Cocina 2"]
    assert run("kitchen.station.create", {"name": "Parrilla", "printer_name": "Barra"}, manager).printer_name == "Barra"


def test_the_printers_of_another_business_are_not_offered_nor_taken(business_printers, hub_b):
    in_b = ctx_for(scope=B)
    with use_hub(hub_b):
        add_printer("Solo B", ctx=in_b)
        assert offered(in_b) == ["Solo B"]

    assert offered() == ["Barra", "Cocina 2"]
    assert refusal("kitchen.station.create", {"name": "Parrilla", "printer_name": "Solo B"}).code == UNKNOWN


@pytest.mark.parametrize("write", ["kitchen.station.create", "kitchen.station.update"])
def test_the_assistants_card_of_a_printer_the_business_lacks_is_refused_before_the_yes(business_printers, write):
    grill = make_station("Grill")
    arguments = {"name": "Parrilla"} if write == "kitchen.station.create" else {"station_id": str(grill.id)}

    failure, _ = before_its_card(ctx_for(), get(write), {**arguments, "printer_name": "Kitchen"})
    taken, _ = before_its_card(ctx_for(), get(write), {**arguments, "printer_name": "Cocina 2"})

    assert (failure.outcome, failure.code) == ("error", UNKNOWN)
    assert taken is None


def test_the_round_of_a_station_goes_to_paper_on_the_printer_chosen_for_it(business_printers, product):
    grill = run("kitchen.station.create", {"name": "Parrilla", "destination": "printer", "printer_name": "cocina 2"})
    burger = product("Burger")
    route_product(burger.id, Station.objects.get(pk=grill.id))
    order = open_check("Table 4")
    add_line(order.id, burger)

    run("kitchen.ticket.send", {"order_id": str(order.id)})

    (sheet,) = PrintJob.objects.filter(document_type="kitchen_order")
    assert sheet.printer.name == "Cocina 2"

