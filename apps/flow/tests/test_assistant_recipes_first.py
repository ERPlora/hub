"""Asked for something to happen on its own, the assistant offers first the ready-made automation an app brings for it
(FLOW-F17, FLOW-F33), and asked whether one of those lacks what its app brings today, it reads it (FLOW-F36).

Told «Quiero que cuando confirme una reserva, al cliente le llegue un WhatsApp avisándole» in a restaurant whose WhatsApp
Inbox brings «Tell the customer by WhatsApp when their reservation is confirmed», the assistant built its own, paused and
with no permissions, twice: none of its searches («crear automatización que envíe WhatsApp al confirmar una reserva»)
found the tools of the ready-made ones, and nothing it read named them. In a salon it read the list of ready-made ones,
said one did it, and built a copy anyway, because the tool that turns one on was not at hand. Asked whether «WhatsApp →
cita reservada» lacked anything its app brings now, it guessed and offered another permission.
"""

import re

import pytest
from live import assistant as shared
from live.assistant import NAMED
from live.operations import get, registry

from apps.flow import recipes
from apps.flow.phrasing import action_label
from apps.flow.tests.conftest import HUB_DB, ctx_for, run
from apps.flow.tests.internal_codes import internal_codes_in
from base import assistant
from base.tenancy.tests.business import A

pytestmark = HUB_DB  # the catalogue is of the apps on in the business (base.activation)

ENABLE = "flow.recipe.enable"
LIST = "flow.recipe.list"
REPAIR = "flow.recipe.repair"
#: What builds an automation of the person's own: a draft or a new one.
BUILDING = ("flow.draft.propose", "flow.flow.create")
#: What changes an automation already built: what the model reached for to «repair» one an app brings. Not the grant
#: as well: naming another tool there puts the word «flow» in its text, and every question about «mis automatizaciones»
#: would bring it before the tool that question asks for.
CHANGING = ("flow.flow.update",)
#: The writes that take a ready-made automation by its ``<app>/<id>``.
RECIPE_WRITES = (ENABLE, "flow.recipe.disable", "flow.recipe.restore", REPAIR)
#: The one the restaurant's QA asked for, which the WhatsApp Inbox brings.
REPORTED_RECIPE = "whatsapp_inbox/reservation_confirmed"
#: What the model searched its tools for, in the QA's conversations, before building its own.
SEARCHED_TO_BUILD = [
    ("es", "crear automatización que envíe WhatsApp al confirmar una reserva"),
    ("es", "crear automatización (flow) con disparador y acción"),
    ("en", "create an automation that sends a WhatsApp when a reservation is confirmed"),
]
TOOL_NAME = re.compile(r"`([a-z][a-z0-9_]*\.[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*)`")


def owner(language: str):
    return ctx_for("hub_owner", language=language)


def told(name: str) -> str:
    """Everything the model reads of the tool ``name``: its description and each datum's."""
    op = registry[name]
    data = shared.input_schema(op).get("properties", {}).values()
    return " ".join([shared.description(op), *(str(datum.get("description", "")) for datum in data)])


def named_tools(name: str) -> set[str]:
    return set(TOOL_NAME.findall(told(name)))


@pytest.mark.parametrize("name", BUILDING)
def test_building_one_sends_the_model_to_the_ready_made_ones_first(name):
    assert {LIST, ENABLE} <= named_tools(name)


def test_the_ready_made_ones_name_the_tools_that_turn_one_on_and_repair_it_and_the_ones_that_would_copy_it():
    assert {ENABLE, REPAIR, *BUILDING} <= named_tools(LIST)


@pytest.mark.parametrize("name", CHANGING)
def test_changing_one_an_app_brings_sends_the_model_to_what_its_app_says(name):
    assert {LIST, REPAIR} <= named_tools(name)


@pytest.mark.parametrize("language", ["es", "en"])
def test_each_tool_the_texts_of_automations_name_is_found_by_its_name(language):
    tools = assistant.tools.catalog(owner(language))
    texts_of = [name for name in tools if name.startswith("flow.")]
    named = {tool for name in texts_of for tool in named_tools(name) if tool in tools}
    assert {LIST, ENABLE, REPAIR} <= named  # positive control: the texts name them
    missed = sorted(
        tool for tool in named if tool not in [op.name for op in assistant.relevance.found(tools, tool, language)]
    )
    assert missed == []


@pytest.mark.parametrize(("language", "search"), SEARCHED_TO_BUILD)
def test_a_search_to_build_one_finds_turning_on_a_ready_made_one(language, search):
    tools = assistant.tools.catalog(owner(language))
    found = [op.name for op in assistant.relevance.found(tools, search, language)]
    assert "flow.flow.create" in found  # positive control: the search is one to build an automation
    assert ENABLE in found


def card_text(fields: list[dict]) -> str:
    return " · ".join(f"{field['label']}: {field['value']}" for field in fields)


@pytest.mark.parametrize("language", ["es", "en"])
@pytest.mark.parametrize("name", RECIPE_WRITES)
def test_the_card_names_the_ready_made_one_by_its_name(name, language):
    """Turning it on names it as the recipes' screen does; the rest act on the automation built from it, which the
    card names as the list does: built in the person's language, by the same name."""
    recipe = recipes.find(A, REPORTED_RECIPE)
    if name != ENABLE:
        run(ENABLE, {"recipe": REPORTED_RECIPE}, owner(language))
    fields = assistant.cards.card(get(name), {"recipe": REPORTED_RECIPE}, language, owner(language))["fields"]
    assert [field["value"] for field in fields if field["name"] == "recipe"] == [
        recipes.words(recipe, language)["name"]
    ]
    assert REPORTED_RECIPE not in card_text(fields)


@pytest.mark.parametrize("language", ["es", "en"])
def test_the_card_of_turning_one_on_says_what_it_does_and_what_it_may_do(language):
    recipe = recipes.find(A, REPORTED_RECIPE)
    refused, shown = assistant.cards.preview(owner(language), get(ENABLE), {"recipe": REPORTED_RECIPE})
    assert refused is None
    text = card_text(shown or [])
    assert recipes.words(recipe, language)["summary"] in text
    reasons = recipes.reasons(recipe, language)
    for grant in recipes.grants(recipe):
        assert action_label(registry[grant], language) in text
        assert reasons[grant].removesuffix(".") in text
    assert internal_codes_in(text) == []
    (allowed,) = [field for field in shown if field["name"] == "grants"]
    # Said one by one: the screen only counts a list that is not marked so («4 elementos»).
    assert allowed.get(NAMED) is True
    # In a list, each sentence goes without its full stop («…a qué número escribir; Leer una cita…»).
    assert [one for one in allowed["value"] if one.endswith(".")] == []


def test_the_card_of_turning_on_one_no_app_brings_here_is_not_drawn_blind():
    refused, shown = assistant.cards.preview(owner("es"), get(ENABLE), {"recipe": "ghost/nothing"})
    assert (refused.outcome, refused.code, shown) == ("error", recipes.NOT_FOUND, None)
