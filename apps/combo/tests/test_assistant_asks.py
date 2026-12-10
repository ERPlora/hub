"""What layer 1 of the assistant's QA says of Menus and combos: which tools it offers, what an employee is never
offered, and that the requests of the real-model QA (hub#1091), in the owner's and the employee's own words, are
offered their existing operation.

Every ask of every tool of combo bringing its tool among the first ten, role by role, in English and in Spanish, out of
the catalogue of a business with every app on and ranked as a turn ranks, is ``base/tests/test_assistant_asks.py``'s
(combo is listed in ``LIVE_ASSISTANT_ASKS_REQUIRED``), as ``live.E020`` over its asks and the guard that no ask copies a
probe of layer 2.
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
from base.tests.test_assistant_asks import TOP, assert_offered_or_found, comparable
from base.tests.test_assistant_asks import offered_place, offered_to, place_of_no_ask, probe_phrases
from base.tests.test_assistant_asks import english_coverage_test, english_words_test, own_words_test

from .conftest import HUB_DB

#: What is asked of a menu whose dish the business has to look up, and what the model searches for then.
ADD_TO_A_COURSE = "añade merluza a los segundos del menú del día"
LOOK_UP_PRODUCTS = "buscar productos de inventario por nombre"
#: The writes of Menus and combos: they need ``combo.manage``, which an employee does not hold, and none of them is one a
#: manager approves, so an employee's assistant is never offered them (the QA's employee probes of them are refusals).
WRITES = {
    "combo.combo.create",
    "combo.combo.update",
    "combo.combo.delete",
    "combo.combo.set_image",
    "combo.combo.set_active",
    "combo.combo.publish",
    "combo.combo.unpublish",
    "combo.combo.renew",
    "combo.group.create",
    "combo.group.update",
    "combo.group.delete",
    "combo.group.reorder",
    "combo.option.create",
    "combo.option.bulk_create",
    "combo.option.update",
    "combo.option.delete",
    "combo.option.reorder",
}
#: The request of hub#1091's QA as the owner said it, and nothing of the tools' ``asks``: before Menus and combos said
#: its asks, «opciones» named no choice of a menu and «ordena» named a device too (the stem of «ordenador»), so the turn
#: offered the changes of a menu, of a choice and of a printer ahead of putting the choices in order, and the model
#: chose to delete the choices and create them again.
REPORTED = (
    "combo.option.reorder",
    "ordena las opciones de Platos QA del Menú QA así: flan, merluza, lentejas y café, incluyendo todas",
)
PROBES_DIR = Path(settings.BASE_DIR) / "tests" / "e2e" / "qa" / "probes"
#: Every probe of layer 2 of Menus and combos, the owner's and the employee's real phrases from QA, and
#: the owner's of the day a restaurant gets ready to sell.
PROBES = [
    probe
    for path in sorted(PROBES_DIR.glob("*.json"))
    for probe in json.loads(path.read_text(encoding="utf-8"))["probes"]
    if probe["app"] == "combo"
]
#: What a person says in words of their own, neither an ask nor a probe of layer 2, one per tool of Menus and combos:
#: each reaches its tool among the first ten by its asks and not without them, so asks that stop reading as people speak
#: fail here, tool by tool.
OWN_WORDS = [
    ("combo.combo.list", "repásame los que tenemos montados y lo que cuesta cada uno"),
    ("combo.combo.get", "¿qué trae el infantil?"),
    ("combo.combo.for_sale", "¿qué se puede pedir ya de mostrador?"),
    ("combo.combo.suggest_image", "¿qué dibujos le pegan al de verano?"),
    ("combo.combo.resolve", "¿a cuánto se queda el degustación con entrecot?"),
    ("combo.combo.create", "monta un vegano nuevo a 14"),
    ("combo.combo.update", "rebájame el infantil a 8,50"),
    ("combo.combo.delete", "el de Navidad no vuelve, quítalo del todo"),
    ("combo.combo.set_image", "para el de invierno quiero el dibujo del cocido"),
    ("combo.combo.set_active", "el menú de verano, que no se venda más por ahora"),
    ("combo.combo.publish", "que la gente vea el vegano desde el móvil"),
    ("combo.combo.unpublish", "el infantil, que ya no lo vea nadie en internet"),
    ("combo.combo.renew", "te paso la pizarra de hoy: pon esos platos en el menú del día"),
    ("combo.group.create", "al infantil le hace falta un plato más: el postre"),
    ("combo.group.update", "deja que elijan dos entrantes"),
    ("combo.group.delete", "el vegano se queda sin postre"),
    ("combo.group.reorder", "quiero que los postres salgan antes que los segundos"),
    ("combo.option.create", "añade merluza a los segundos"),
    ("combo.option.bulk_create", "mete de golpe tres postres en el infantil"),
    ("combo.option.update", "nos hemos quedado sin natillas en el infantil"),
    ("combo.option.delete", "ya no damos gazpacho de entrante"),
    ("combo.option.reorder", "que el helado salga el primero de los postres"),
]
#: Menus' group of the choices of a course (its ``assistant_synonyms``): «opción» and «elección» name what
#: ``combo.option`` (and ``modifier.option``) is of, as «option» and «choice» do.
CHOICES = ("opcion", "opciones", "eleccion", "elecciones", "option", "options", "choice", "choices")
#: The places an ask of another app keeps free below the first ten: the asks of the next app to say its own take them.
ROOM = 2


def test_menus_and_combos_is_listed_so_layer_1_sweeps_every_ask_of_it():
    """Menus and combos is in ``LIVE_ASSISTANT_ASKS_REQUIRED``: ``base/tests/test_assistant_asks.py`` ranks each of its
    asks for every role and language, and ``live.E020`` requires them of each of its tools."""
    assert "combo" in settings.LIVE_ASSISTANT_ASKS_REQUIRED


def test_combo_offers_its_twenty_two_tools():
    """Menus and combos' tools are its twenty-two operations (``AI``, never ``INTERNAL``): a silent drop of a tool fails.
    The upload of a photo of its own (the form's file) and the reaction to Inventory's deletion are none."""
    tools = {name for name, op in registry.items() if op.app_label == "combo" and assistant.tools.is_tool(op)}
    assert all(isinstance(registry[name].ai_spec(), AI) for name in tools)
    assert len(tools) == 22
    assert WRITES < tools
    assert not {"combo.combo.upload_image", "combo.option.drop_product"} & tools


@HUB_DB  # the catalogue is of the apps on in the business (base.activation) and of the person's role
def test_an_employee_is_never_offered_a_change_of_the_menus(catalog_of):
    owner = catalog_of(Membership.Role.OWNER, "es")
    employee = catalog_of(Membership.Role.EMPLOYEE, "es")
    assert WRITES <= set(owner)
    assert WRITES.isdisjoint(employee), sorted(WRITES & set(employee))
    assert "combo.combo.for_sale" in employee  # positive control: an employee reads what the till may sell


def test_the_reported_request_is_a_probe_of_layer_2():
    name, phrase = REPORTED
    assert probe_phrases().get(comparable(phrase)) == f"qa20261108.owner.es.{name}"


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
def test_putting_the_choices_in_order_is_offered_ahead_of_deleting_and_creating_them_again(catalog_of):
    """hub#1091: the owner's request offers the reorder of the choices among the first ten and ahead of every other
    change of Menus and combos, deleting and creating a choice included."""
    tools = catalog_of(Membership.Role.OWNER, "es")
    name, phrase = REPORTED
    place = place_of_no_ask(tools, name, phrase)
    assert place is not None and place <= TOP, place
    ranked = offered_to(tools, phrase)
    ahead = [tool for tool in ranked[: place - 1] if tool in WRITES]
    assert ahead == [], ahead


#: The task the model searches for when a probe brings its tool past the places of a turn.
SEARCHED = {"combo.option.bulk_create": "añadir varias opciones a un menú"}


@HUB_DB  # the catalogue is of the apps on in the business (base.activation) and of the person's role
@pytest.mark.parametrize("probe", PROBES, ids=[probe["id"] for probe in PROBES])
def test_every_probe_of_menus_offers_its_tool_to_whoever_may_run_it(catalog_of, probe):
    """The phrases of layer 2 of Menus and combos, the ones the model answered right too: a tool of Menus that a new ask
    elsewhere pushes out of the ones a turn offers, or past them out of what the search of its task finds
    (``SEARCHED``), fails here before the real-model QA sees it. What the employee asks of a change of the menus is a
    refusal: the tool is not theirs to be offered."""
    role = {"owner": Membership.Role.OWNER, "employee": Membership.Role.EMPLOYEE}[probe["role"]]
    tools = catalog_of(role, probe["language"])
    if probe["expect"] == "refused":
        assert (probe["role"], probe["tool"] in WRITES) == ("employee", True)
        assert probe["tool"] not in tools
        return
    assert_offered_or_found(tools, probe["tool"], probe["phrase"], SEARCHED.get(probe["tool"]), probe["language"])


test_a_request_in_the_persons_own_words_reaches_its_tool_by_its_asks = in_hubs(own_words_test(OWN_WORDS, "es"))


#: What the owner says in English in words of their own for each tool of Menus that needs one, neither
#: an ask nor a probe of layer 2: its English asks lift it among the first ten (``assert_its_asks_lift``).
OWN_WORDS_EN = [
    ("combo.combo.create", "make a new takeaway one at 9.90"),
    ("combo.combo.delete", "the Christmas one won't come back, drop it for good"),
    ("combo.combo.for_sale", "what is on offer at the counter for customers?"),
    ("combo.combo.get", "what comes in the kids' one?"),
    ("combo.combo.list", "go over the ones we have and what each costs"),
    ("combo.combo.resolve", "how much would the tasting one come to with steak?"),
    ("combo.combo.set_image", "for the summer one use the paella drawing"),
    ("combo.combo.set_active", "stop selling the summer one for now"),
    ("combo.combo.publish", "customers should see the vegan one on the internet"),
    ("combo.combo.unpublish", "stop showing the kids' one to customers online"),
    ("combo.combo.renew", "update the dishes to match the board"),
    ("combo.combo.suggest_image", "what would suit the summer one?"),
    ("combo.combo.update", "bring the kids' one down to 8.50"),
    ("combo.group.create", "the kids' one needs one more: dessert"),
    ("combo.group.delete", "the vegan one no longer has desserts"),
    ("combo.group.reorder", "desserts should come out before the mains"),
    ("combo.group.update", "make drinks optional in the kids' one"),
    ("combo.option.bulk_create", "put three desserts in the kids' one in a go"),
    ("combo.option.create", "the vegan one gets salad among its starters"),
    ("combo.option.delete", "we no longer do gazpacho as a starter"),
    ("combo.option.reorder", "ice cream should be the first of the desserts"),
    ("combo.option.update", "we've run out of custard for the kids' one"),
]
test_a_request_in_english_is_lifted_by_its_english_asks = in_hubs(english_words_test(OWN_WORDS_EN))
test_each_tool_has_its_own_english_words = english_coverage_test("combo", OWN_WORDS_EN)


def test_every_tool_of_menus_has_a_phrase_of_its_own():
    """``OWN_WORDS`` covers every tool once: a tool whose asks no phrase of a person's own reaches would let its asks
    change unseen (the sweep of ``base`` ranks only the asks themselves)."""
    tools = sorted(name for name, op in registry.items() if op.app_label == "combo" and assistant.tools.is_tool(op))
    assert sorted(name for name, _ in OWN_WORDS) == tools


def test_the_hub_reads_an_opcion_and_an_eleccion_as_a_choice_of_a_course():
    """Menus' own words (its ``assistant_synonyms``): «las opciones» and «las elecciones» name what ``combo.option`` is
    of, as «options» and «choices» do; without the Hub's group, neither does (positive control)."""
    assert CHOICES in apps.get_app_config("combo").assistant_synonyms
    option = shared.stem("option")
    for phrase in ("ordena las opciones del segundo plato", "¿qué elecciones tiene el postre?"):
        assert any(option in concept for concept in shared.asked([phrase], (CHOICES,)).concepts), phrase
        assert not any(option in concept for concept in shared.asked([phrase]).concepts), phrase


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
def test_the_choices_named_as_elecciones_bring_their_reorder_only_with_the_hubs_group(catalog_of):
    """A phrase that is no ask and no probe: with the Hub's group of the choices, the reorder of the choices is among the
    first ten; without it, «elecciones» names nothing and the reorder falls out of them."""
    tools = catalog_of(Membership.Role.OWNER, "es")
    phrase = "ordena las elecciones del segundo plato: pollo, merluza y tortilla"
    assert comparable(phrase) not in probe_phrases()
    assert "combo.option.reorder" in offered_to(tools, phrase)[:TOP]
    without = tuple(group for group in assistant.relevance.synonyms() if group != CHOICES)
    assert "combo.option.reorder" not in offered_to(tools, phrase, synonyms=without)[:TOP]


@HUB_DB  # the catalogue is of the apps on in the business (base.activation) and of the person's role
@pytest.mark.parametrize("role", [Membership.Role.OWNER, Membership.Role.ADMIN])
@pytest.mark.parametrize("language", ["en", "es"])
def test_a_value_of_a_customers_field_takes_no_place_from_the_choices_of_a_menu(catalog_of, role, language):
    """``customer.field.update`` adds a value to a customer's field («XL» to the size field): said as «la opción XL» /
    «an XL option», its ask was read as a choice of a menu once the Hub's group of the choices existed and fell past
    the tenth place, the last ``base/tests/test_assistant_asks.py`` allows."""
    tools = catalog_of(role, language)
    name = "customer.field.update"
    places = {ask: offered_place(tools, name, ask, language) for ask in shared.asks_of(tools[name])[language]}

    assert {ask: place for ask, place in places.items() if place is None or place > TOP - ROOM} == {}


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
@pytest.mark.parametrize(
    ("language", "said", "task", "name"),
    [
        ("es", ADD_TO_A_COURSE, LOOK_UP_PRODUCTS, "combo.option.create"),
        ("es", ADD_TO_A_COURSE, LOOK_UP_PRODUCTS, "combo.option.bulk_create"),
        ("es", "cambia el suplemento de la merluza en el menú del día a 2 €", LOOK_UP_PRODUCTS, "combo.option.update"),
        ("en", "add hake to the main courses of the set menu", "find inventory products by name", "combo.option.create"),
        ("en", "change the supplement of the hake in the set menu to 2 €", "find inventory products by name",
         "combo.option.update"),
    ],
)
def test_a_search_keeps_the_tool_the_request_was_using(catalog_of, language, said, task, name):
    """The change the model was making needs a product by the name Inventory has for it: looking it up took the change
    out of the next round, and the model went on choice by choice, with a card for each."""
    tools = catalog_of(Membership.Role.OWNER, language)

    def offered(searched=(), called=()) -> list[str]:
        found = assistant.relevance.relevant(tools, [said], language, searched=searched, called=called)
        return [op.name for op in found]

    assert name in offered()
    assert name not in offered(searched=[task])  # positive control: the search alone pushes it out
    after = offered(searched=[task], called=[name])
    assert name in after
    assert "inventory.product.list" in after
