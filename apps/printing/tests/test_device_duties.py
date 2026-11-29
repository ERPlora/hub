"""What Printing says of a device of the hub before an entry on another one signs it out because the plan covers no
more devices at a time (BASE-F57, PRINTING-F18): base asks every app that declares ``device_duties``, and Printing
answers, for the hub's devices it is asked about, the active printers each one prints on, by name."""

from apps.printing.models import Printer
from apps.printing.tests.conftest import HUB_DB, A, printer, run
from apps.printing.tests.test_signed_out_by_the_plan import hub_device, set_up_tablet
from base.device_duties import duties_of

pytestmark = HUB_DB


def test_a_device_that_prints_says_on_which_printers():
    device, token = hub_device()
    set_up_tablet(printer("Kitchen", usage="kitchen"), printer("Bar"), token=token)
    assert duties_of(A.key, [device.pk]) == {device.pk: ["Prints on Bar, Kitchen"]}


def test_a_printer_switched_off_is_not_said():
    device, token = hub_device()
    bar, kitchen = printer("Bar"), printer("Kitchen", usage="kitchen")
    set_up_tablet(bar, kitchen, token=token)
    Printer.objects.filter(pk=kitchen.id).update(is_active=False)
    assert duties_of(A.key, [device.pk]) == {device.pk: ["Prints on Bar"]}


def test_a_device_that_prints_nothing_or_was_retired_says_nothing():
    laptop, _ = hub_device()
    device, token = hub_device()
    row = set_up_tablet(printer("Bar"), token=token)
    assert duties_of(A.key, [laptop.pk]) == {}
    run("printing.device.retire", {"device_id": str(row.id)})
    assert duties_of(A.key, [device.pk]) == {}


def test_asked_about_no_device_nobody_is_asked():
    assert duties_of(A.key, []) == {}
