"""What the person's words offered and what the model has already called in a request stay at hand when it then
searches for something else (``base.assistant.find_tools``). Asked to add a dish to a course of the menu, it called the
right change, was told the dish is not in Inventory by that name and searched how to look products up: what the search
found took the places of the change, so the model went on by hand, with a card for each step. Told which sale paid a
voucher already sold, it searched first for the list that finds the voucher, lost the change the words had offered and
answered that it could not do it.

The calls are read from the conversation, in the same messages as its searches: those of the request still open.
"""

import pytest
from live import assistant as shared

from base import assistant
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.assistant_context import EMPLOYEE, MANAGER, ctx, owner_of_a
from base.tests.test_app_activation import set_rows
from base.tests.test_assistant_tool_search import answer, names, search_call, turn, user
from base.tests.test_services_assistant import asked, call

__all__ = ["in_business_a"]

pytestmark = HUB_DB

SAID = "añade merluza a los segundos del menú del día"
#: Words that do not bring the change: the model searches for it.
PUT = "pon la merluza de segundo"
FIRST = "añadir un plato a un menú"
TASK = "buscar productos de inventario por nombre"
CHANGE = "combo.option.create"
MENUS_ON = {label: "on" for label in ("combo", "inventory", "tax", "sale", "customer", "reservation", "kitchen")}


def called(name: str, call_id: str = "w1") -> list[dict]:
    """The model's call to the tool ``name`` and its answer, as the conversation keeps them."""
    made = call(name, {}, call_id)
    return [asked(made), answer(made, '{"error": {"code": "not_found"}}')]


def searched(task: str = TASK) -> list[dict]:
    made = search_call(task)
    return [asked(made), answer(made)]


def offered(context, *messages: dict) -> list[str]:
    return names(turn(context, *messages)["tools"])


def test_the_change_the_words_offered_is_still_offered_after_a_search(make_user):
    context = owner_of_a(make_user, "es")
    change = shared.tool_name(CHANGE)
    assert change in offered(context, user(SAID))
    after = offered(context, user(SAID), *searched())
    assert {change, "inventory__product__list"} <= set(after)
    assert len(after) <= 2 * assistant.relevance.PLACES + 1


def test_the_change_the_model_found_and_called_is_still_offered_after_another_search(make_user):
    context = owner_of_a(make_user, "es")
    change = shared.tool_name(CHANGE)
    talk = [user(PUT), *searched(FIRST)]
    assert change not in offered(context, user(PUT))
    assert change in offered(context, *talk)
    assert change not in offered(context, *talk, *searched())  # positive control: the latest search pushes it out
    after = offered(context, *talk, *called(CHANGE), *searched())
    assert {change, "inventory__product__list"} <= set(after)


def test_it_stays_after_the_person_answers_the_assistants_question_and_another_search(make_user):
    context = owner_of_a(make_user, "es")
    question = {"role": "assistant", "content": "La merluza no está en Inventario. ¿La doy de alta?"}
    rest = [*searched(), question, user("Sí, a 14 €"), *searched("ver las categorías del inventario")]
    assert shared.tool_name(CHANGE) not in offered(context, user(PUT), *searched(FIRST), *rest)  # positive control
    after = offered(context, user(PUT), *searched(FIRST), *called(CHANGE), *rest)
    assert {shared.tool_name(CHANGE), "inventory__category__list"} <= set(after)


def test_calling_what_the_search_found_leaves_the_tools_as_they_were(make_user):
    """The tools go first in every call to the provider: in another order, it would read the whole conversation again."""
    context = owner_of_a(make_user, "es")
    talk = [user(SAID), *called(CHANGE), *searched()]
    before = turn(context, *talk)["tools"]
    assert "inventory__product__list" in names(before)
    assert turn(context, *talk, *called("inventory.product.list", "r1"))["tools"] == before


def test_a_tool_of_a_request_already_done_does_not_come_back(make_user):
    """A write the model asked for closes the request: what it called for it is not what is asked now."""
    context = owner_of_a(make_user, "es")
    later = [{"role": "assistant", "content": "Hecho."}, user("Gracias."), user("¿Qué vendí hoy?"), *searched()]
    done = [user(SAID), *called("combo.combo.get", "r1"), *called(CHANGE)]
    assert offered(context, *done, *later) == offered(context, *later)
    assert shared.tool_name(CHANGE) not in offered(context, *done, *later)


def test_a_tool_the_person_may_no_longer_use_does_not_come_back():
    talk = [user("create an item"), *called("demo.item.create"), *searched("list the items")]
    assert "demo__item__create" in offered(ctx(MANAGER), *talk)
    assert "demo__item__create" not in offered(ctx(EMPLOYEE), *talk)


VOUCHER_PAID = "El bono 5 cortes de Lucía lo pagó con la venta 20261229-0009, apúntalo"
LINK = "service.grant.link"


def test_the_change_the_words_offered_stays_while_the_model_looks_up_what_it_changes(make_user):
    """Told which sale paid a voucher already sold, the model searched first for the list that finds the voucher: what
    it found took the place of the change the words had offered, and it answered that it could not do it."""
    context = owner_of_a(make_user, "es")
    link = shared.tool_name(LINK)
    assert link in offered(context, user(VOUCHER_PAID))
    talk = [user(VOUCHER_PAID), *searched("listar bonos vendidos de un cliente")]
    assert {link, "service__grant__list"} <= set(offered(context, *talk))
    read = [*called("service.grant.list", "r1"), *called("sale.sale.get", "r2")]
    assert link in offered(context, *talk, *read)


@pytest.mark.parametrize(("state", "comes"), [("on", True), ("off", False)])
def test_a_tool_of_an_app_turned_off_since_does_not_come_back(make_user, state, comes):
    set_rows(**{**MENUS_ON, "combo": state})
    after = offered(owner_of_a(make_user, "es"), user(PUT), *searched(FIRST), *called(CHANGE), *searched())
    assert (shared.tool_name(CHANGE) in after) is comes
