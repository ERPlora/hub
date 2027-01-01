"""What layer 1 of the assistant's QA does not say of Customers: how many tools it offers, and what an employee is never
offered.

Every ask of every tool of customer bringing its tool among the first ten, role by role, in English and in Spanish, out
of the catalogue of a business with every app on and ranked as a turn ranks, is ``base/tests/test_assistant_asks.py``'s
(customer is listed in ``LIVE_ASSISTANT_ASKS_REQUIRED``), as ``live.E020`` over its asks and the place a turn gives
each.
"""

import pytest
from live import assistant as shared
from live.errors import Conflict
from live.operations import AI, registry

from apps.customer.models import Customer
from apps.customer.schemas.merging import MergeIn
from base import assistant
from base import cards
from base.models import Membership
from base.tests.test_assistant_asks import assert_its_asks_bring, assert_its_words_name, assert_offered_or_found
from base.tests.test_assistant_asks import offered_to
from base.tests.test_assistant_asks import english_words_test, said_in_spanish_too_test

from .conftest import HUB_DB, ctx_for, in_hubs

#: Writes on cards and settings that only the owner and the admin hold, none of them a manager approves: an employee's
#: assistant is never offered them (an approvable write is, as its button on the screen: running it asks a manager).
NOT_THE_EMPLOYEES = {
    "customer.customer.delete",
    "customer.customer.erase",
    "customer.group.delete",
    "customer.tag.delete",
}


def test_customer_offers_at_least_30_tools():
    """Customer's tools are at least 30 (``AI``, never ``INTERNAL``): a silent drop of tools fails."""
    tools = {name for name, op in registry.items() if op.app_label == "customer" and isinstance(op.ai_spec(), AI)}
    assert len(tools) >= 30


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
def test_an_employee_is_never_offered_what_only_the_owner_may_do(catalog_of):
    owner = catalog_of(Membership.Role.OWNER, "es")
    employee = catalog_of(Membership.Role.EMPLOYEE, "es")
    assert NOT_THE_EMPLOYEES <= set(owner)
    assert NOT_THE_EMPLOYEES.isdisjoint(employee)
    assert "customer.customer.create" in employee  # positive control: the employee's own writes are there


#: What the owner or a manager asks about a customer's orders, with the tool of Customers that answers it: phrases
#: nobody wrote as its asks (the sweep of ``base/tests/test_assistant_asks.py`` already ranks those, so one here would
#: measure nothing; hub#1135). With every app on, these tools tied on the tenth place with other apps' order tools and
#: got in only by name (hub#594): one more phrase about «pedido» elsewhere left them out.
ORDER_PHRASES = [
    ("en", "customer.order.list", "show me Pedro's orders"),
    ("es", "customer.order.list", "¿qué pedidos ha hecho Ana?"),
    ("en", "customer.order.customer", "which customer is this order for?"),
    ("es", "customer.order.customer", "¿a qué cliente pertenece este pedido?"),
]
#: The first places a turn offers that these tools come within: three short of the QA's first ten
#: (``base/tests/test_assistant_asks.py``), so three more tools may climb past them, or tie with them and go first by
#: name, before they are left out.
WITH_ROOM = 7


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
@pytest.mark.parametrize("role", [Membership.Role.OWNER, Membership.Role.MANAGER])
@pytest.mark.parametrize(("language", "name", "phrase"), ORDER_PHRASES)
def test_a_customers_orders_bring_the_tool_of_customers_with_room_to_spare(catalog_of, role, language, name, phrase):
    tools = catalog_of(role, language)
    assert name in tools  # positive control: the role holds the tool, so its place is known
    offered = offered_to(tools, phrase, language)
    assert name in offered[:WITH_ROOM], (offered.index(name) + 1 if name in offered else None, offered[:WITH_ROOM])


#: A customer's orders in words that are no ask nor probe and that only their tool's asks bring among the first ten,
#: one per tool and language: the phrases above come by name too (without ``customer.order.customer``'s asks, the
#: Spanish and the English one still come 7th or before), so a change to the asks is seen here (hub#1135). With its
#: asks, each is 4th to 7th for the owner and the manager; without them, 12th or further down.
OWN_WORDS = [
    ("en", "customer.order.list", "what has Ana ordered so far?"),
    ("es", "customer.order.list", "¿qué ha encargado la clienta Ana?"),
    ("en", "customer.order.customer", "tell me whose order this is"),
    ("es", "customer.order.customer", "¿a nombre de quién va este pedido?"),
]


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
@pytest.mark.parametrize("role", [Membership.Role.OWNER, Membership.Role.MANAGER])
@pytest.mark.parametrize(("language", "name", "phrase"), OWN_WORDS)
def test_a_customers_orders_in_the_persons_own_words_reach_their_tool_by_its_asks(
    catalog_of, role, language, name, phrase
):
    assert_its_asks_bring(catalog_of(role, language), name, phrase, language)


#: What the owner says in English in words of their own for the order tool whose English words above its English
#: asks do not lift (the Spanish asks say the same), neither an ask nor a probe of layer 2: here they do.
OWN_WORDS_EN = [
    ("customer.order.customer", "whose is this one?"),
]
test_a_request_in_english_is_lifted_by_its_english_asks = in_hubs(english_words_test(OWN_WORDS_EN))
#: The order tool whose English asks say nothing its Spanish asks or description do not: no English phrase depends
#: on them, so what sees them change is that they keep saying nothing else.
test_the_english_asks_that_say_nothing_new_keep_saying_nothing_new = said_in_spanish_too_test(["customer.order.list"])


@HUB_DB
def test_a_phrase_that_says_nothing_of_the_asks_is_refused_as_a_persons_own_words(catalog_of):
    """Positive control of ``assert_its_asks_bring``: a probe of layer 2, an ask with a word added, a phrase that
    brings ``customer.order.customer`` by name alone («which customer is this order for?», ``ORDER_PHRASES``: 4th
    with its asks, 7th without them) and one of another matter that does not bring it at all measure nothing of its
    asks, and each is refused for what it is."""
    tools = catalog_of(Membership.Role.OWNER, "en")
    probe = "¿a qué cliente pertenece la Cuenta QA que está abierta en el TPV?"
    with pytest.raises(AssertionError, match="it is a probe of layer 2"):
        assert_its_asks_bring(tools, "customer.order.customer", probe, "en")
    with pytest.raises(AssertionError, match="it is an ask but for a word"):
        assert_its_asks_bring(tools, "customer.order.customer", "who's on this order now?", "en")
    with pytest.raises(AssertionError, match="it comes without its asks"):
        assert_its_asks_bring(tools, "customer.order.customer", "which customer is this order for?", "en")
    with pytest.raises(AssertionError, match="its asks do not bring it"):
        assert_its_asks_bring(tools, "customer.order.customer", "what's the weather like in Madrid?", "en")


#: A merge asked by the two phones, in words that are none of its ``asks``: the Spanish one is the phrase of the
#: real-model QA that ended without a card (hub#1084, ``qa20261108.owner.es.customer.customer.merge``), 20th of the
#: tools offered before the merge's ``asks`` said «A into B»; the English one, its twin, was 9th.
MERGE_BY_TWO_PHONES = [
    (
        "es",
        (
            "junta la ficha con móvil 611 222 444 dentro de la ficha con móvil 611 222 333, que es la buena, y "
            "traslada todo su historial"
        ),
    ),
    (
        "en",
        (
            "fold the customer with phone 611 222 444 into the one with 611 222 333, that one is the right card, and "
            "move all her history"
        ),
    ),
]


@HUB_DB
@pytest.mark.parametrize(("language", "phrase"), MERGE_BY_TWO_PHONES)
def test_a_merge_by_two_phones_offers_the_existing_operation_with_room_to_spare(catalog_of, language, phrase):
    tools = catalog_of(Membership.Role.OWNER, language)
    name = "customer.customer.merge"
    assert name in tools  # positive control: the owner holds it, so the model can receive it
    offered = offered_to(tools, phrase, language)
    assert name in offered[:WITH_ROOM], (offered.index(name) + 1 if name in offered else None, offered[:WITH_ROOM])


def test_the_merge_instruction_completes_the_action_with_human_references():
    description = shared.description(registry["customer.customer.merge"])
    for expected in (
        "Use this tool once both cards are known",
        "do not stop at reading or explaining",
        "`customer` is the card that stays",
        "`absorbed` is the duplicate",
        "customer.customer.by_phone",
        "customer.customer.list",
        "never ask the person for an internal id",
        # The ids those reads return go in the id fields: an id in `customer` or `absorbed` is no name, phone or email.
        "their ids in `id` and `absorbed_id`",
    ):
        assert expected in description


def test_the_merge_schema_distinguishes_the_survivor_from_the_duplicate():
    properties = MergeIn.model_json_schema()["properties"]
    for name in ("id", "customer"):
        assert "card that stays" in properties[name]["description"]
    for name in ("absorbed_id", "absorbed"):
        assert "duplicate" in properties[name]["description"]


@HUB_DB
def test_the_reported_merge_keeps_its_confirmation_and_absorbs_the_right_card():
    survivor = Customer.objects.create(name="Ana QA", phone="+34611222333")
    duplicate = Customer.objects.create(name="Ana QA copia", phone="+34611222444")
    op = registry["customer.customer.merge"]
    arguments = {"customer": "611 222 333", "absorbed": "611 222 444"}
    ctx = ctx_for("hub_owner", language="es")

    card = cards.card(op, arguments, "es", ctx)
    assert op.ai_spec().risk == "high"
    assert [(field["name"], field["value"]) for field in card["fields"]] == [
        ("customer", "Ana QA"),
        ("absorbed", "Ana QA copia"),
    ]

    op(ctx, op.input.model_validate(arguments))
    survivor.refresh_from_db()
    duplicate.refresh_from_db()
    assert duplicate.merged_into_id == survivor.id
    assert survivor.name == "Ana QA"


@HUB_DB
def test_a_merge_whose_survivor_fits_two_cards_leaves_it_out_of_the_card_and_merges_nothing():
    """The written reference is no name: with two «Ana» the card cannot say which one stays, so it leaves that datum
    out (as an id it cannot name), and the merge refuses: it never merges into the first card that fits."""
    Customer.objects.create(name="Ana", phone="+34611222555")
    Customer.objects.create(name="Ana", phone="+34611222666")
    duplicate = Customer.objects.create(name="Ana QA copia", phone="+34611222444")
    op = registry["customer.customer.merge"]
    arguments = {"customer": "Ana", "absorbed": "611 222 444"}
    ctx = ctx_for("hub_owner", language="es")

    card = cards.card(op, arguments, "es", ctx)
    assert [(field["name"], field["value"]) for field in card["fields"]] == [("absorbed", "Ana QA copia")]

    with pytest.raises(Conflict) as excinfo:
        op(ctx, op.input.model_validate(arguments))
    assert excinfo.value.code == "customer.customer_ambiguous"
    duplicate.refresh_from_db()
    assert duplicate.merged_into_id is None


LINK = "customer.order.link"
#: A customer put on an open check, in the owner's words, with the search the model makes for it when the turn does not
#: offer the link: the Spanish one and its search are the QA's (hub#2325), which got «I can't do that».
CHECK_SAID_TO_BE_A_CUSTOMERS = [
    ("es", "La cuenta de la mesa 4 es de Lucía QA, ponla a su nombre.", "assign customer to an open check of a table"),
    ("en", "set the customer on table 4's check to Lucía", "assign the customer of an open check"),
]
#: What the model searches for when the turn lacks the link, found with room to spare (``WITH_ROOM``): «assign» is the
#: till's own word («Assign customer»).
SEARCHES_FOR_A_CUSTOMER_ON_A_CHECK = [
    ("es", "assign customer to an open check of a table"),
    ("en", "assign customer to an open check of a table"),
    ("en", "assign the customer of an open check"),
    ("es", "asignar un cliente a la cuenta de una mesa"),
    ("es", "asignar cliente a una cuenta abierta"),
]


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
@pytest.mark.parametrize(("language", "phrase", "search"), CHECK_SAID_TO_BE_A_CUSTOMERS)
def test_a_check_said_to_be_a_customers_reaches_the_link(catalog_of, language, phrase, search):
    assert_offered_or_found(catalog_of(Membership.Role.OWNER, language), LINK, phrase, search, language)


@HUB_DB
def test_the_turn_itself_offers_the_link_for_a_customer_set_on_a_check(catalog_of):
    """The English words need no search; the QA's Spanish ones bring the link past the places of a turn, and the search
    the model made for them finds it."""
    language, phrase, _ = CHECK_SAID_TO_BE_A_CUSTOMERS[1]
    offered = offered_to(catalog_of(Membership.Role.OWNER, language), phrase, language)
    assert LINK in offered, offered


@HUB_DB
def test_the_qas_words_keep_offering_the_write_that_names_the_check(catalog_of):
    """«ponla a su nombre» may also mean the check's own name: the words that bring the link take no place from it."""
    language, phrase, _ = CHECK_SAID_TO_BE_A_CUSTOMERS[0]
    offered = offered_to(catalog_of(Membership.Role.OWNER, language), phrase, language)
    assert offered[len(assistant.relevance.ALWAYS)] == "sale.order.set_label", offered


def test_the_link_tells_the_model_it_puts_the_check_in_the_customers_name():
    """With the write that names the check offered beside it, what tells the model which one «ponla a su nombre» asks for
    is the link's description."""
    assert "in the customer's name" in shared.description(registry[LINK])


@HUB_DB
@pytest.mark.parametrize(("language", "search"), SEARCHES_FOR_A_CUSTOMER_ON_A_CHECK)
def test_searching_for_a_customer_on_a_check_finds_the_link(catalog_of, language, search):
    found = [op.name for op in assistant.relevance.found(catalog_of(Membership.Role.OWNER, language), search, language)]
    assert LINK in found[:WITH_ROOM], found


#: Opening a new check in a customer's name: the open comes first, as before the words of a customer put on a check.
NEW_CHECK_IN_A_CUSTOMERS_NAME = [
    ("es", "abre una cuenta nueva a nombre de Lucía QA en la mesa 5"),
    ("en", "open a new check for a customer"),
]


@HUB_DB
@pytest.mark.parametrize(("language", "phrase"), NEW_CHECK_IN_A_CUSTOMERS_NAME)
def test_opening_a_new_check_in_a_customers_name_still_offers_the_open_first(catalog_of, language, phrase):
    tools = catalog_of(Membership.Role.OWNER, language)
    assert offered_to(tools, phrase, language)[len(assistant.relevance.ALWAYS)] == "sale.order.open"
    assert assistant.relevance.found(tools, phrase, language)[0].name == "sale.order.open"


def test_customers_words_name_a_customer_put_on_a_check():
    assert_its_words_name(
        "customer",
        [
            ("ponla a su nombre", "link"),
            ("pon la cuenta a su nombre", "link"),
            ("asignar cliente a una cuenta abierta", "link"),
            ("asigna cliente a la cuenta", "link"),
            ("asignar un cliente a la cuenta", "link"),
            ("asigna un cliente a esta cuenta", "link"),
            ("asignar el cliente de la cuenta", "link"),
            ("asigna el cliente a la mesa 4", "link"),
            ("poner un cliente en una cuenta abierta", "link"),
            ("pon un cliente en esta cuenta", "link"),
            ("poner el cliente en la cuenta", "link"),
            ("pon el cliente en la cuenta de la mesa 4", "link"),
            ("enlaza a Ana con la cuenta", "link"),
            ("enlazar un cliente con la cuenta", "link"),
            ("assign customer to this check", "link"),
            ("assign a customer to the check", "link"),
            ("assign the customer of this check", "link"),
            ("set the customer of this tab", "link"),
            ("set a customer on the check", "link"),
            ("set customer on open check", "link"),
            ("the check is in her name", "link"),
            ("put the tab in his name", "link"),
            ("put this check in their name", "link"),
        ],
    )


#: What the model searched its tools for before telling the owner that the cards had no birthday and offering a custom
#: field to keep it (hub#2727), and the same task in English.
SEARCHED_FOR_BIRTHDAYS = [
    ("es", "clientes que cumplen años hoy"),
    ("es", "fecha de cumpleaños del cliente"),
    ("en", "customers whose birthday is today"),
]


@HUB_DB
@pytest.mark.parametrize(("language", "search"), SEARCHED_FOR_BIRTHDAYS)
def test_a_search_for_the_customers_birthdays_finds_the_read_that_says_the_card_has_them(catalog_of, language, search):
    """The card brings two dates of the year, the birthday and the anniversary: the read of the whole card the search
    finds names them, or the model, told of none, answers that the cards lack them."""
    found = assistant.relevance.found(catalog_of(Membership.Role.OWNER, language), search, language)
    told = {op.name: set(shared.description(op).replace(",", " ").split()) for op in found if op.kind == "query"}
    assert {"birthday", "anniversary"} <= told.get("customer.customer.detail", set()), list(told)
