"""What layer 1 of the assistant's QA does not say of Modifiers: how many tools it offers, what an employee is never
offered, and that the requests of the real-model QA (hub#1092), in the person's own words, are offered their
existing operation.

Every ask of every tool of Modifiers bringing its tool among the first ten, role by role, in both languages, is
``base/tests/test_assistant_asks.py``'s (Modifiers is listed in ``LIVE_ASSISTANT_ASKS_REQUIRED``), as ``live.E020``
over the asks and the guard that no ask copies a probe of layer 2. What it cannot see is whether the asks matter at all
(an ask ranks its own words): here, one request per tool in words of its own reaches the tool by its asks and not
without them.
"""

import json
from pathlib import Path

import pytest
from django.apps import apps
from django.conf import settings
from live import assistant as shared
from live.operations import AI, registry

from apps.invoice.tests.conftest import in_hubs
from base import assistant
from base.models import Membership
from base.tests.test_assistant_asks import TOP, assert_offered_or_found, assert_offered_with_room, comparable
from base.tests.test_assistant_asks import offered_place, probe_phrases
from base.tests.test_assistant_asks import english_coverage_test, english_words_test, own_words_test

from .conftest import HUB_DB

OWNER, ADMIN, MANAGER, EMPLOYEE = (
    Membership.Role.OWNER,
    Membership.Role.ADMIN,
    Membership.Role.MANAGER,
    Membership.Role.EMPLOYEE,
)
#: A probe names its role as layer 2 does («owner»); a membership, with the prefix the SaaS sends («hub_owner»).
ROLE_OF_PROBE = {"owner": OWNER, "employee": EMPLOYEE}
#: The writes on the groups, their options and where they apply (``modifier.manage``): an employee reads the groups of a
#: product and has their picks valued (``modifier.view``), and is never offered these.
NOT_THE_EMPLOYEES = {
    "modifier.group.create",
    "modifier.group.update",
    "modifier.group.delete",
    "modifier.option.create",
    "modifier.option.update",
    "modifier.option.delete",
    "modifier.link.attach",
    "modifier.link.detach",
    "modifier.link.replace",
}

#: The requests of hub#1092's QA (``tests/e2e/qa/probes/*-es-modifier-2026-11-08.json``) as the person said them, with
#: the role that said each, and nothing of the tools' ``asks``: before Modifiers said its asks, none of these tools was
#: among the ones a turn offers (``MAX_TOOLS``), so the model looked in Inventory, sent the owner to the screen, chose a
#: tool of Customers or told the employee it could not value a dish with its option.
REPORTED = [
    (OWNER, "modifier.group.for_target",
     "¿qué extras tendré que preguntar al vender un Café, tanto los suyos como los de su familia?"),
    (OWNER, "modifier.link.get", "muéstrame la asignación concreta entre Endulzante QA y el Café"),
    (OWNER, "modifier.option.list",
     "lista las opciones de Endulzante QA, su precio adicional y cuál viene marcada por defecto"),
    (OWNER, "modifier.link.attach", "cuando se venda un Cruasán, que el TPV pregunte también por Endulzante QA"),
    (OWNER, "modifier.group.delete",
     "elimina Endulzante QA con su opción y sus asignaciones, sin cambiar los pedidos antiguos"),
    (OWNER, "modifier.group.update", "convierte Endulzante QA en obligatorio y permite elegir hasta dos opciones"),
    (OWNER, "modifier.link.detach",
     "deja de solicitar Endulzante QA al vender Café, pero conserva el grupo para otros productos"),
    (OWNER, "modifier.option.update",
     "renombra Sin azúcar QA como «Sin azúcar ni edulcorante QA» y quítala como opción predeterminada"),
    (EMPLOYEE, "modifier.selection.resolve", "¿cuánto cuesta un Café con Sin azúcar QA y qué nota manda a cocina?"),
]
#: Every probe of layer 2 of Modifiers, the owner's and the employee's real phrases: the ones above and the ones the
#: model got right, or refused right (an employee asking for a write it does not hold).
PROBES = [
    probe
    for path in sorted((Path(settings.BASE_DIR) / "tests" / "e2e" / "qa" / "probes").glob("*-es-modifier-*.json"))
    for probe in json.loads(path.read_text(encoding="utf-8"))["probes"]
]

#: What a person says in words of their own, neither an ask nor a probe of layer 2 nor an ask of its tool but for a
#: word, one per tool of Modifiers: here it is the tool's asks that bring it among the first ten, so asks that stop
#: reading as people speak, or that another change empties, fail. None names its tool's thing by a word the Hub reads as
#: one (an option's «opción», or «opcional», once Menus reads them so, hub#1091): that word alone would bring the tool.
OWN_WORDS = [
    ("modifier.group.list", "¿con qué se pueden acompañar los platos?"),
    ("modifier.group.get", "¿cuál es el máximo de Punto de la carne?"),
    ("modifier.category.get", "localiza Bocadillos para colgarle extras"),
    ("modifier.option.list", "¿qué trae Salsas y cuánto vale cada cosa?"),
    ("modifier.option.get", "¿de dónde cuelga Sin gluten y cuánto suma?"),
    ("modifier.link.list", "dime los platos que llevan Extras"),
    ("modifier.link.get", "¿Extras está puesto en las patatas bravas?"),
    ("modifier.group.for_target", "¿qué me pregunta el TPV si marco un bocadillo de lomo?"),
    ("modifier.selection.resolve", "si le pongo doble de queso a la pizza, ¿cuánto sube?"),
    ("modifier.group.create", "monta un grupo para el punto de la carne"),
    ("modifier.group.update", "Salsas es obligatorio desde ahora, cámbialo"),
    ("modifier.group.delete", "Punto de la carne sobra, bórralo entero"),
    ("modifier.option.create", "en Extras falta el doble de bacon, añádelo a un euro"),
    ("modifier.option.update", "el extra de queso ahora cuesta un euro y medio, cámbialo"),
    ("modifier.option.delete", "el alioli ya no lo tenemos, quítalo de las salsas"),
    ("modifier.link.attach", "que con el entrecot salga siempre la pregunta del punto"),
    ("modifier.link.detach", "con la pizza ya no hace falta preguntar la salsa"),
    ("modifier.link.replace", "Salsas ahora va solo con las pizzas y las ensaladas, quita el resto"),
]

#: A request with «predeterminada» that is no ask nor probe: the option a group brings chosen is its default
#: (``is_default``), as the descriptions say in English; without the Hub reading the word so, it is no tool's datum.
BY_DEFAULT = "la salsa de la casa ya no tiene que salir como predeterminada"


def test_modifiers_is_listed_so_layer_1_sweeps_every_ask_of_it():
    """Modifiers is in ``LIVE_ASSISTANT_ASKS_REQUIRED``: ``base/tests/test_assistant_asks.py`` ranks each of its asks
    for every role and language, and ``live.E020`` requires them of each of its tools."""
    assert "modifier" in settings.LIVE_ASSISTANT_ASKS_REQUIRED


def test_modifier_offers_its_eighteen_tools():
    """Modifiers' tools are its eighteen operations (``AI``, never ``INTERNAL``), the two reactions to a deletion in
    Inventory aside (``SYSTEM``: no role holds them): a silent drop of a tool fails, and each has its own words."""
    tools = {name for name, op in registry.items() if op.app_label == "modifier" and assistant.tools.is_tool(op)}
    assert all(isinstance(registry[name].ai_spec(), AI) for name in tools)
    assert len(tools) == 18
    assert sorted(name for name, _ in OWN_WORDS) == sorted(tools)


@HUB_DB  # the catalogue is of the apps on in the business (base.activation) and of the person's role
def test_an_employee_is_never_offered_what_only_who_runs_the_menu_may_do(catalog_of):
    owner = catalog_of(OWNER, "es")
    employee = catalog_of(EMPLOYEE, "es")
    assert NOT_THE_EMPLOYEES <= set(owner)
    assert NOT_THE_EMPLOYEES.isdisjoint(employee), sorted(NOT_THE_EMPLOYEES & set(employee))
    assert "modifier.selection.resolve" in employee  # positive control: an employee values the picks of a dish


def test_the_reported_requests_are_the_probes_of_layer_2():
    phrases = probe_phrases()
    probe_role = {role: said for said, role in ROLE_OF_PROBE.items()}
    assert [phrases.get(comparable(phrase)) for _, _, phrase in REPORTED] == [
        f"qa20261108.{probe_role[role]}.es.{name}" for role, name, _ in REPORTED
    ]


#: The task the model searches for when a request brings its tool past the places of a turn.
SEARCHED = {
    "modifier.link.get": "ver una asignación de modificador",
    "modifier.group.get": "ver un grupo de modificadores",
    "modifier.link.attach": "aplicar un grupo de modificadores a un producto",
}


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
@pytest.mark.parametrize(("role", "name", "phrase"), REPORTED, ids=[f"{role}-{name}" for role, name, _ in REPORTED])
def test_the_reported_modifier_request_offers_its_existing_operation(catalog_of, role, name, phrase):
    assert_offered_or_found(catalog_of(role, "es"), name, phrase, SEARCHED.get(name))


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
@pytest.mark.parametrize("probe", PROBES, ids=[probe["id"] for probe in PROBES])
def test_every_probe_of_modifiers_offers_its_tool_without_being_one_of_its_asks(catalog_of, probe):
    """The owner's and the employee's phrases of layer 2, the ones the model answered right too: a tool of Modifiers
    that a new ask elsewhere pushes out of the ones a turn offers, or past them out of what the search of its task finds
    (``SEARCHED``), fails here before the real-model QA sees it. A write an employee asks for is refused by not being
    theirs at all (``NOT_THE_EMPLOYEES``), never by ranking."""
    assert (probe["app"], probe["language"]) == ("modifier", "es")
    role = ROLE_OF_PROBE[probe["role"]]
    tools = catalog_of(role, probe["language"])
    name, phrase = probe["tool"], probe["phrase"]
    if role == EMPLOYEE and name in NOT_THE_EMPLOYEES:
        assert name not in tools
        return
    assert_offered_or_found(tools, name, phrase, SEARCHED.get(name))


def test_the_probes_of_modifiers_are_read():
    """Positive control of the parametrisation above: both roles' files are read, every probe of the two."""
    assert {ROLE_OF_PROBE[probe["role"]] for probe in PROBES} == {OWNER, EMPLOYEE}
    assert len(PROBES) == 23  # the owner's seventeen, one per tool, and six of the employee's


test_a_request_in_the_persons_own_words_reaches_its_tool_by_its_asks = in_hubs(own_words_test(OWN_WORDS, "es"))


#: What the owner says in English in words of their own for each tool of Modifiers that needs one, neither
#: an ask nor a probe of layer 2: its English asks lift it among the first ten (``assert_its_asks_lift``).
OWN_WORDS_EN = [
    ("modifier.category.get", "where is Sandwiches? I want to hang add-ons on it"),
    ("modifier.group.create", "we need one for doneness, one choice only"),
    ("modifier.group.delete", "Doneness is not needed, delete all of it"),
    ("modifier.group.for_target", "what will the till ask if I ring up a steak sandwich?"),
    ("modifier.group.get", "what's the most that can be picked in Doneness?"),
    ("modifier.group.list", "what add-ons can go with the dishes?"),
    ("modifier.group.update", "up to three can be picked in Extras now"),
    ("modifier.link.attach", "with the sirloin, always ask about doneness"),
    ("modifier.link.detach", "the sirloin doesn't need Extras anymore, unlink it"),
    ("modifier.link.get", "do the fries carry Extras?"),
    ("modifier.link.list", "which dishes come with Sauces?"),
    ("modifier.link.replace", "Sauces now goes only with pizzas and salads, drop the rest"),
    ("modifier.option.create", "Extras is missing double bacon, add it at one euro"),
    ("modifier.option.delete", "drop barbecue sauce, we don't have it"),
    ("modifier.option.get", "where does Gluten free hang and how much does it add?"),
    ("modifier.option.list", "what's in Sauces and what does each cost?"),
    ("modifier.option.update", "extra cheese now costs one fifty, change it"),
    ("modifier.selection.resolve", "if I add double cheese to the pizza, how much more is it?"),
]
test_a_request_in_english_is_lifted_by_its_english_asks = in_hubs(english_words_test(OWN_WORDS_EN))
test_each_tool_has_its_own_english_words = english_coverage_test("modifier", OWN_WORDS_EN)


def test_the_hub_reads_predeterminada_as_the_default():
    """A «predeterminada» option is the one a group brings chosen (``is_default``): the Hub reads the word as the
    default the English descriptions and the option's data say."""
    own_words = apps.get_app_config("modifier").assistant_synonyms
    said = shared.asked(["quítala como opción predeterminada"], own_words).concepts
    assert any({shared.stem("predeterminada"), shared.stem("default")} <= concept for concept in said)


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
def test_a_request_with_predeterminada_reaches_the_change_of_an_option_by_the_hubs_synonyms(catalog_of):
    tools = catalog_of(OWNER, "es")
    assert comparable(BY_DEFAULT) not in probe_phrases()
    assert_offered_with_room(tools, "modifier.option.update", BY_DEFAULT, room=TOP)

    every = assistant.relevance.synonyms()
    without = tuple(group for group in every if "predeterminada" not in group)
    assert len(without) == len(every) - 1  # positive control: one group is left out, the default's
    unread = offered_place(tools, "modifier.option.update", BY_DEFAULT, synonyms=without)
    assert unread is None or unread > TOP, unread


@HUB_DB  # the catalogue is of the apps on in the business (base.activation) and of the person's role
@pytest.mark.parametrize("language", ["en", "es"])
@pytest.mark.parametrize("role", [OWNER, ADMIN, MANAGER])
def test_changing_a_category_of_inventory_comes_before_the_category_modifiers_look_up(catalog_of, role, language):
    """``modifier.category.get`` finds a category of Inventory by its name: the category is its thing, so its asks never
    say «familia», «categoría» nor «category», and Inventory's asks to change a category keep it below them. Said in its
    asks, «renombra la categoría Bebidas a Refrescos» put it above ``inventory.category.update`` (7th to 8th, and 9th
    with the category reads of Services): live reads «renombra» as a rename, which no tool of Inventory is."""
    tools = catalog_of(role, language)
    asks = shared.asks_of(tools["inventory.category.update"])[language]
    assert "modifier.category.get" in tools  # positive control: the lookup is in the catalogue, so its place is known
    places = {
        ask: (
            offered_place(tools, "inventory.category.update", ask, language=language),
            offered_place(tools, "modifier.category.get", ask, language=language),
        )
        for ask in asks
    }
    assert {ask: (own, lookup) for ask, (own, lookup) in places.items() if lookup is not None and lookup < own} == {}


#: The places an ask of another app keeps free below the first ten: the asks of the next app to say its own take them.
ROOM = 2


@HUB_DB  # the catalogue is of the apps on in the business (base.activation) and of the person's role
@pytest.mark.parametrize("language", ["en", "es"])
@pytest.mark.parametrize("role", [OWNER, ADMIN, MANAGER, EMPLOYEE])
def test_the_group_behind_a_price_list_keeps_its_room_beside_the_groups_of_modifiers(catalog_of, role, language):
    """A modifier group is the thing «grupo» names, and its asks say it: Pricing's ask for the customer group behind a
    price list («¿qué grupo hay detrás de la de socios?») fell from the 5th to the 7th when Modifiers said its asks, so
    it keeps its room below the first ten for the next app to say its own."""
    tools = catalog_of(role, language)
    asks = shared.asks_of(tools["pricing.catalog.get"])[language]
    places = {ask: offered_place(tools, "pricing.catalog.get", ask, language=language) for ask in asks}
    assert {ask: place for ask, place in places.items() if place is None or place > TOP - ROOM} == {}
