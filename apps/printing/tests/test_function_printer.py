"""The printer chosen for a function in the settings, read before the assistant's card as the change will take it: one
of that function and active, by its id or its name; null leaves the function to its first active printer."""

import uuid

import pytest
from live.errors import InvalidPayload, PermissionDenied

from apps.printing.tests.conftest import HUB_DB, ctx_for, printer, run

pytestmark = HUB_DB

CHECK = "printing.settings.check"


def test_the_chosen_printers_are_read_as_the_settings_will_take_them():
    """Each by its id and its full name, which the assistant's card says of a printer said by its words."""
    kitchen, till = printer("Cocina", usage="kitchen"), printer("Caja")
    out = run(CHECK, {"kitchen_printer": "cocina", "receipt_printer": str(till.id), "label_printer": None})
    assert (out.kitchen_printer_id, out.receipt_printer_id, out.label_printer_id, out.bar_printer_id) == (
        kitchen.id,
        till.id,
        None,
        None,
    )
    assert (out.kitchen_printer_name, out.receipt_printer_name, out.label_printer_name, out.bar_printer_name) == (
        "Cocina",
        "Caja",
        None,
        None,
    )


@pytest.mark.parametrize(
    ("chosen", "message"),
    [
        ("Nowhere", "There is no printer called “Nowhere”. The business's printers: “Caja” (Receipt) and “Old” (Kitchen)."),
        ("Caja", "That printer does not have this role."),
        ("Old", "That printer is inactive."),
    ],
    ids=["unknown", "of-another-function", "inactive"],
)
def test_a_printer_the_settings_refuse_is_refused_at_its_field(chosen, message):
    printer("Caja")
    printer("Old", usage="kitchen", address="10.0.0.2", is_active=False)
    with pytest.raises(InvalidPayload) as refused:
        run(CHECK, {"kitchen_printer": chosen})
    assert refused.value.fields == {"kitchen_printer": message}


def test_whoever_may_not_change_the_settings_may_not_check_them():
    with pytest.raises(PermissionDenied):
        run(CHECK, {"kitchen_printer": None}, ctx_for("hub_employee"))


def test_a_printer_chosen_by_an_id_it_no_longer_has_is_refused_without_listing_names():
    """The Settings screen sends the id of the printer it shows: one deleted meanwhile is not a name the person said."""
    printer("Caja")
    with pytest.raises(InvalidPayload) as refused:
        run(CHECK, {"kitchen_printer": str(uuid.uuid7())})
    assert refused.value.fields == {"kitchen_printer": "There is no printer with that name."}
