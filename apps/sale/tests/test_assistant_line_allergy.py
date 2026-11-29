"""A guest's allergy said to the assistant for their dish is marked on the dish's line (SALE-F41), never turned down
as the customer's health data, which only the «Health and allergies» block of the card keeps (CUSTOMER-F32).

Told «La clienta de la 4 es celíaca, márcalo en su plato.» with table 4's check open, the assistant answered twice
that it could not keep health data and sent the person to the customer's card: «clienta» brings Customers' tools,
whose free texts said it had no tool for allergies at all, so it never searched for the one of the line.

Told «Añade a la mesa 6 una de bravas sin picante para la chica, que tiene alergia, y mándala a cocina», an employee's
assistant wrote «alergia» in the dish's note and never asked which: the words of adding a dish do not bring the tool of
the allergy, and the note of the tool that adds it said only that it is for the kitchen and the ticket.
"""

import pytest
from live.assistant import description, tool_name
from live.assistant.tools import tool_parameters
from live.context import OperationContext
from live.operations import get, registry

from apps.sale.tests.conftest import HUB_DB, ctx_for
from base import assistant
from base.models import Membership
from base.permissions import access_for
from base.tenancy.tests.business import A
from base.tests.assistant_context import owner_of_a
from base.tests.test_assistant_asks import assert_offered_or_found

LINE_ALLERGY = "sale.order.set_line_allergy"
#: The owner's words in the QA of a restaurant's lunch service, said twice in new conversations, with no dish named.
REPORTED = "La clienta de la 4 es celíaca, márcalo en su plato."
#: What the model searches for when other words bring no tool of the line, as the customer's texts tell it to.
SEARCHES = [
    ("es", "mark an allergy on a dish"),
    ("es", "mark a customer's allergy on their dish"),
    ("es", "marcar la alergia de un cliente en su plato"),
    ("es", "mark a celiac guest's dish"),
    ("en", "mark an allergy on a dish"),
]
#: An employee's words in the QA of a restaurant, said twice in new conversations, with no allergen named.
ALLERGIC_DISH = "Añade a la mesa 6 una de bravas sin picante para la chica, que tiene alergia, y mándala a cocina"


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
@pytest.mark.parametrize("language", ["es", "en"])
def test_the_reported_allergy_is_offered_the_tool_of_the_line_with_no_search(language):
    tools = assistant.tools.catalog(ctx_for("hub_owner", language=language))
    assert_offered_or_found(tools, LINE_ALLERGY, REPORTED, None, language)


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
@pytest.mark.parametrize(("language", "search"), SEARCHES)
def test_the_search_for_an_allergy_on_a_dish_finds_the_tool_of_the_line(language, search):
    tools = assistant.tools.catalog(ctx_for("hub_owner", language=language))
    assert LINE_ALLERGY in [op.name for op in assistant.relevance.found(tools, search, language)]


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
def test_no_text_of_the_reported_turn_says_an_allergy_on_a_dish_has_no_tool(make_user):
    texts = turn_texts(owner_of_a(make_user, "es"), REPORTED)
    to_the_card = [text for text in texts if "Never for allergies, sensitivity tests or other health data" in text]

    assert to_the_card  # positive control: «clienta» brings Customers' tools, which send health data to the card
    for text in to_the_card:
        assert "You have no tool for them" not in text
        assert "An allergy to mark on a dish someone will eat is not kept on the card" in text
        assert "it goes on that dish's line, with a tool you find by searching for it." in text


def test_the_tool_of_the_line_says_it_is_no_health_data_and_asks_for_the_dish():
    said = " ".join(description(get(LINE_ALLERGY)).split())
    assert "It is not the health data of the customer's card and needs no permission of theirs." in said
    assert "If the person does not say which dish, ask which one." in said
    assert "(a celiac: gluten)" in said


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


def offered_to_an_employee(make_user, said: str, language: str = "es") -> dict[str, dict]:
    """The tools the first round of an employee's turn offers for ``said``, by their name as the model sees it."""
    user = make_user("eva", host=A.key, role=Membership.Role.EMPLOYEE)
    ctx = OperationContext(scope=A, actor=user, permissions=access_for(user, A), language=language)
    turn = get("base.assistant.turn")
    plan = turn(ctx, turn.input(messages=[{"role": "user", "content": said}])).model_dump(mode="json")
    return {tool["name"]: tool for tool in plan["tools"]}


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
@pytest.mark.parametrize(
    ("language", "said"),
    [
        ("es", ALLERGIC_DISH),
        ("en", "Add a bravas, not spicy, to table 6 for the girl, who has an allergy, and send it to the kitchen"),
    ],
)
def test_a_dish_for_someone_who_has_an_allergy_brings_the_tool_of_the_line_with_no_search(make_user, language, said):
    offered = offered_to_an_employee(make_user, said, language)

    assert tool_name("sale.order.add_line") in offered  # positive control: the dish is added with the tool of a line
    assert tool_name(LINE_ALLERGY) in offered


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
def test_the_dish_of_a_guest_with_an_allergy_is_offered_saying_where_the_allergy_goes(make_user):
    offered = offered_to_an_employee(make_user, ALLERGIC_DISH)

    assert tool_name("sale.order.add_line") in offered  # positive control: the dish is added with the tool of a line
    of_a_check = {tool_name(op.name) for op in check_tools()}
    notes = [note for name, tool in offered.items() if name in of_a_check for note in line_notes(tool["parameters"])]
    assert notes and all(LINE_ALLERGY in note for note in notes)


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
def test_the_search_for_the_tool_a_note_names_finds_it():
    tools = assistant.tools.catalog(ctx_for("hub_employee", language="es"))
    assert LINE_ALLERGY in [op.name for op in assistant.relevance.found(tools, LINE_ALLERGY, "es")]


def test_the_tool_of_the_line_asks_which_allergens_when_none_is_said():
    said = " ".join(description(get(LINE_ALLERGY)).split())
    assert "If the person does not say which allergens, ask which ones." in said
