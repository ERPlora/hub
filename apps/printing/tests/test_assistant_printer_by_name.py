"""A write of Printing that names its printer by its name is checked before the assistant's card: a printer the
business does not have («Kitchen», its function said in English) never reaches the card, where it would only fail after
the person's yes. The refusal names the business's printers with their functions, so the model asks again with one of
them."""

import json
import uuid

import pytest
from django.utils import translation
from live.context import OperationContext
from live.operations import get, registry

from apps.printing.models import Printer, Usage
from apps.printing.tests.conftest import HUB_DB, RECEIPT, A, ctx_for, printer
from base import assistant
from base.tests.assistant_context import before_its_card

pytestmark = HUB_DB

PRINTERS = {"ZZA-Barra": "receipt", "ZZA-Cocina": "kitchen", "ZZA-Etiquetas": "label"}

#: Every write of Printing the assistant may name a printer for by its name: the datum that names it, the rest of what
#: it sends, and how it refuses a printer the business does not have (the settings, at the field the person filled).
BY_NAME = {
    "printing.printer.test": ("printer", {}, "printing.printer_not_found"),
    "printing.printer.test_drawer": ("printer", {}, "printing.printer_not_found"),
    "printing.printer.update": ("printer", {"paper_width": 58}, "printing.printer_not_found"),
    "printing.job.create": ("printer", {"document_type": "receipt", "document": RECEIPT}, "printing.printer_not_found"),
    "printing.settings.update": ("kitchen_printer", {"receipt_copies": 2}, "invalid_payload"),
}


@pytest.fixture
def restaurant():
    for name, usage in PRINTERS.items():
        printer(name, usage=usage)


def before_the_card(name: str, arguments: dict, ctx: OperationContext | None = None):
    return before_its_card(ctx or ctx_for(language="es"), get(name), arguments)


def said(name: str, printer_name: str) -> dict:
    field, rest, _ = BY_NAME[name]
    return {field: printer_name, **rest}


def names_a_printer(field: str) -> bool:
    return field == "printer" or field.endswith("_printer")


def test_every_write_of_printing_that_takes_a_printer_by_its_name_is_here():
    takes_it = {
        op.name
        for op in registry.values()
        if op.app_label == "printing" and op.kind == "command" and assistant.tools.is_tool(op)
        and any(names_a_printer(field) for field in op.input.model_fields)
    }
    assert takes_it == set(BY_NAME)


@pytest.mark.parametrize("name", BY_NAME)
def test_no_card_is_drawn_for_a_printer_the_business_does_not_have(restaurant, name):
    refused, shown = before_the_card(name, said(name, "Kitchen"))
    assert (refused.outcome, refused.code, shown) == ("error", BY_NAME[name][2], None)


def test_no_card_chooses_a_printer_of_another_function_for_a_function(restaurant):
    refused, shown = before_the_card("printing.settings.update", said("printing.settings.update", "ZZA-Barra"))
    assert (refused.outcome, refused.code, shown) == ("error", "invalid_payload", None)
    assert list(json.loads(refused.content)["error"]["fields"]) == ["kitchen_printer"]


@pytest.mark.parametrize("name", BY_NAME)
def test_a_printer_said_by_its_name_in_any_case_reaches_the_card(restaurant, name):
    assert before_the_card(name, said(name, "zza-cocina")) == (None, None)


def test_the_refusal_names_the_businesss_printers_with_their_functions(restaurant):
    """In the person's language, as their request runs."""
    with translation.override("es"):
        refused, _ = before_the_card("printing.printer.test", said("printing.printer.test", "Cocina"))
        listed = [f"«{name}» ({Usage(usage).label})" for name, usage in PRINTERS.items()]
    told = json.loads(refused.content)["error"]["message"]
    assert listed[1] == "«ZZA-Cocina» (Cocina)"
    assert [one for one in listed if one not in told] == []


def test_a_new_job_without_a_given_printer_reaches_the_card(restaurant):
    """Its printer is the one of its function: nothing to check."""
    assert before_the_card("printing.job.create", BY_NAME["printing.job.create"][1]) == (None, None)


def test_whoever_only_prints_is_not_refused_the_card_of_a_test_page(restaurant):
    """A role of the business may print without seeing the printers' settings: the check asks no more than the write."""
    prints_only = OperationContext(scope=A, actor="cashier", permissions=frozenset({"printing.print"}), language="es")
    assert before_the_card("printing.printer.test", said("printing.printer.test", "ZZA-Cocina"), prints_only) == (None, None)


def test_a_printer_said_by_an_id_it_does_not_have_names_no_printer(restaurant):
    """The id comes first: its name beside it was not looked for, so the refusal does not say it is missing."""
    refused, _ = before_the_card(
        "printing.printer.update", {"printer_id": str(uuid.uuid7()), "printer": "ZZA-Cocina", "paper_width": 58}
    )
    assert json.loads(refused.content)["error"]["message"] == "There is no printer with that name."


@pytest.mark.parametrize("name", ["printing.printer.test", "printing.printer.test_drawer", "printing.printer.update"])
def test_a_printer_said_by_its_id_reaches_the_card_whatever_the_words_beside_it(restaurant, name):
    """The write takes the printer by its id: words beside it that no printer has refuse nothing."""
    till = Printer.objects.get(name="ZZA-Barra")
    assert before_the_card(name, {"printer_id": str(till.id), "printer": "Terraza", **BY_NAME[name][1]}) == (None, None)
