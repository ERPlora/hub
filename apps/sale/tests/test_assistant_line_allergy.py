"""A guest's allergy said to the assistant for their dish is marked on the dish's line (SALE-F41), never turned down
as the customer's health data, which only the «Health and allergies» block of the card keeps (CUSTOMER-F32).

Told «La clienta de la 4 es celíaca, márcalo en su plato.» with table 4's check open, the assistant answered twice
that it could not keep health data and sent the person to the customer's card: «clienta» brings Customers' tools,
whose free texts said it had no tool for allergies at all, so it never searched for the one of the line.

Told «Añade a la mesa 6 una de bravas sin picante para la chica, que tiene alergia, y mándala a cocina», an employee's
assistant wrote «alergia» in the dish's note and never asked which: the words of adding a dish do not bring the tool of
the allergy, and the note of the tool that adds it said only that it is for the kitchen and the ticket.
"""

import inspect

from live.assistant.tools import tool_parameters
from live.operations import get, registry

from apps.sale.tests.conftest import HUB_DB, ctx_for
from base import assistant
from base.tests.assistant_context import owner_of_a

LINE_ALLERGY = "sale.order.set_line_allergy"
#: The owner's words in the QA of a restaurant's lunch service, said twice in new conversations, with no dish named.
REPORTED = "La clienta de la 4 es celíaca, márcalo en su plato."


def turn_texts(ctx, said: str) -> list[str]:
    """Every text of the tools a turn sends the model for ``said``: each description and each datum's."""
    turn = get("base.assistant.turn")
    plan = turn(ctx, turn.input(messages=[{"role": "user", "content": said}])).model_dump(mode="json")
    texts = []
    for tool in plan["tools"]:
        texts.append(tool["description"])
        texts += [datum.get("description", "") for datum in tool["parameters"].get("properties", {}).values()]
    return [" ".join(text.split()) for text in texts]


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
def test_no_text_of_the_reported_turn_says_an_allergy_on_a_dish_has_no_tool(make_user):
    texts = turn_texts(owner_of_a(make_user, "es"), REPORTED)
    to_the_card = [text for text in texts if "Never for allergies, sensitivity tests or other health data" in text]

    assert to_the_card  # positive control: «clienta» brings Customers' tools, which send health data to the card
    for text in to_the_card:
        assert "You have no tool for them" not in text
        assert "An allergy to mark on a dish someone will eat is not kept on the card" in text
        assert "it goes on that dish's line, with a tool you find by searching for it." in text


def test_the_mark_of_the_line_says_it_is_no_health_data_of_the_customers_card():
    said = " ".join(inspect.getdoc(get(LINE_ALLERGY).fn).split())
    assert "It is not health data of the customer's card and needs no consent of theirs." in said
    assert "(gluten for a celiac)" in said


def line_notes(parameters: dict) -> list[str]:
    """The description of the note of each line a tool's ``parameters`` take: an object with a ``quantity`` and its
    ``notes`` (a check's own notes take no quantity)."""
    objects = [parameters, *parameters.get("$defs", {}).values()]
    return [
        " ".join(obj["properties"]["notes"].get("description", "").split())
        for obj in objects
        if {"notes", "quantity"} <= set(obj.get("properties", {}))
    ]


def check_tools() -> list:
    """The assistant's tools of an open check: the only lines that take a customer's allergy (a ticket made by hand in
    the kitchen, with no check, keeps it in its note)."""
    return [op for op in registry.values() if op.name.startswith("sale.order.") and assistant.tools.is_tool(op)]


def test_every_note_of_a_line_of_a_check_sends_an_allergy_to_the_tool_of_the_line():
    noted = {op.name: notes for op in check_tools() if (notes := line_notes(tool_parameters(op)))}

    # positive control: adding a dish, a menu or a line typed by hand, opening a check with lines and changing a line
    assert {
        "sale.order.add_line",
        "sale.order.add_combo_line",
        "sale.order.add_open_line",
        "sale.order.open",
        "sale.order.update_line",
    } <= set(noted)
    assert [name for name, notes in noted.items() if not all(LINE_ALLERGY in note for note in notes)] == []


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
def test_the_search_for_the_tool_a_note_names_finds_it():
    tools = assistant.tools.catalog(ctx_for("hub_employee", language="es"))
    assert LINE_ALLERGY in [op.name for op in assistant.relevance.found(tools, LINE_ALLERGY, "es")]
