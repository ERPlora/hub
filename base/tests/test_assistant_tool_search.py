"""The search the assistant has in every turn (``base.assistant.find_tools``): a turn offers only the fifteen tools
that best match the person's words, so when none of them does what was asked, the model searches the person's whole
catalogue for the task and the next round of the same request offers what it found.

Before it, a phrase that shared no word with the tool it needed left that tool out of the turn, and the model answered
that it could not do it («No puedo listar los productos de la categoría Bebidas desde aquí»).
"""

import pytest
from live import assistant as shared
from live.operations import get

from base import assistant
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.assistant_context import EMPLOYEE, MANAGER, ctx, owner_of_a

__all__ = ["in_business_a"]

pytestmark = HUB_DB  # the catalogue is of the apps on in the business (base.activation)

SEARCH = "base.assistant.find_tools"


def searched(context, query: str) -> list[dict]:
    op = get(SEARCH)
    return op(context, op.input(query=query)).model_dump(mode="json")["tools"]


def names(tools: list[dict]) -> list[str]:
    return [tool["name"] for tool in tools]


def answer(call: dict, content: str = "{}") -> dict:
    return {"role": "tool", "tool_call_id": call["call_id"], "content": content}


def user(text: str) -> dict:
    return {"role": "user", "content": text}


def test_the_search_is_the_assistants_own_and_takes_no_place_from_the_persons_tools(make_user):
    """It is no tool of the person's (``base.assistant.*``): it never ranks, so every tool a turn offers keeps the place
    its words give it, and the search takes the last one."""
    tools = assistant.tools.catalog(owner_of_a(make_user, "es"))
    assert SEARCH not in tools
    ranking = assistant.relevance.ranking(tools)
    for said in ("Sube un 5 % las bebidas", "¿Qué vendí hoy?"):
        ranked = [op.name for op in shared.relevant(tools, [said], "es", **ranking)]
        offered = [op.name for op in assistant.relevance.relevant(tools, [said], "es")]
        assert offered == [*ranked[: assistant.relevance.PLACES], SEARCH]


def test_after_a_search_the_turn_offers_what_it_found_first_and_every_tool_the_words_offered(make_user):
    """What the model searched for goes right after what is always at hand, and the tools the person's words offered
    before the search are all still offered: twice the fifteen places at most."""
    context = owner_of_a(make_user, "es")
    tools = assistant.tools.catalog(context)
    said, task = "¿cuántos productos tengo?", "crear una franja de reservas"
    found = [op.name for op in assistant.relevance.found(tools, task, "es")]
    before = [op.name for op in assistant.relevance.relevant(tools, [said], "es")]
    offered = [op.name for op in assistant.relevance.relevant(tools, [said], "es", searched=[task])]
    always = list(assistant.relevance.ALWAYS)
    assert offered[: len(always) + len(found)] == [*always, *found]
    assert set(before) <= set(offered)
    assert len(before) == 16 < len(offered) <= 2 * assistant.relevance.PLACES + 1
    assert offered[-1] == SEARCH


def test_a_search_finds_the_tools_of_the_task_described_with_what_each_does(make_user):
    found = searched(owner_of_a(make_user, "en"), "list the products of a category")
    assert "inventory__product__list" in names(found)
    assert all(tool["description"] for tool in found)
    assert len(found) <= shared.FOUND


def test_a_search_never_finds_what_the_person_may_not_use():
    assert "demo__item__create" in names(searched(ctx(MANAGER), "create an item"))
    assert "demo__item__create" not in names(searched(ctx(EMPLOYEE), "create an item"))


def test_a_search_never_finds_what_every_turn_already_offers(make_user):
    found = names(searched(owner_of_a(make_user, "en"), "search the help and the documentation"))
    assert found
    assert not set(found) & {shared.tool_name(name) for name in (*assistant.relevance.ALWAYS, SEARCH)}


#: What a person said that left out the tool it needed, and the task the model searches for then, as a model writes
#: it: in English and in the person's language.
LEFT_OUT = [
    pytest.param(
        "es",
        "Sube un 5 % las bebidas",
        ("list the products of a category", "ver los productos de una categoría"),
        "inventory.product.list",
        id="hub-1853",
    ),
    pytest.param(
        "en",
        "Three bottles of water got broken, and I just counted the soft drinks, there are 40 left",
        ("write off broken stock", "dar de baja el stock roto"),
        "inventory.stock.write_off",
        id="hub-1882",
    ),
    pytest.param(
        "es",
        "Pero la tónica es nueva y no la teníamos, ¿no puedes darla de alta tú? Es de las bebidas y la vendemos a "
        "2,50 €.",
        ("create a product", "crear un producto"),
        "inventory.product.create",
        id="hub-1894",
    ),
    pytest.param(
        "es",
        "El que ya no vendemos es el flan casero.",
        ("delete a product", "borrar un producto"),
        "inventory.product.delete",
        id="hub-1895",
    ),
    pytest.param(
        "es",
        "Daniel, a partir de ahora, los sábados sale a las 15:00 en vez de a las 19:00; el resto de días sigue igual.",
        ("change an employee's work schedule", "cambiar el horario de un empleado"),
        "staff.schedule.update",
        id="hub-1896",
    ),
    pytest.param(
        "es",
        "cambia «Sin cilantro» por «Nada de cilantro»",
        ("change a quick note", "cambiar una nota rápida"),
        "sale.quick_note.update",
        id="hub-1201",
    ),
    pytest.param(
        "en",
        'change "Well done" to "Medium"',
        ("change a text", "cambiar un texto"),
        "sale.quick_note.update",
        id="live-167",
    ),
    pytest.param(
        "es",
        "sustituye «Poco hecho» por «Al punto»",
        ("replace a text", "sustituir un texto"),
        "sale.quick_note.update",
        id="live-168",
    ),
    pytest.param(
        "es",
        "registra una entrada de 12 unidades de tarta",
        ("receive goods into stock", "recibir mercancía"),
        "inventory.stock.receive",
        id="hub-1834",
    ),
    pytest.param(
        "es",
        "quita Fichajes del menú",
        ("turn off an app", "desactivar una app"),
        "base.app.disable",
        id="hub-1837",
    ),
    pytest.param(
        "es",
        "apunta que ha llegado el pedido de harina",
        ("record received stock", "registrar la entrada de mercancía"),
        "inventory.stock.receive",
        id="hub-1848",
    ),
    pytest.param(
        "en",
        "record an entry of 20 € in the shift",
        ("add a cash movement", "apuntar un movimiento de caja"),
        "cash_register.movement.add",
        id="hub-1852",
    ),
    pytest.param(
        "es",
        "Me he quedado sin tinte: que no se pueda reservar el tinte de raíz hasta que me llegue el pedido",
        ("change a service", "cambiar un servicio"),
        "service.service.update",
        id="hub-1903",
    ),
    pytest.param(
        "es",
        "Carmen Ruiz se ha mudado y ya no viene: anula la cita que tenía el jueves y márcala como inactiva, sin "
        "borrar su ficha",
        ("change a customer's card", "cambiar la ficha de una clienta"),
        "customer.customer.update",
        id="hub-1904",
    ),
    pytest.param(
        "es",
        "véndele a Ana un abono de 10 sesiones",
        ("sell a session pack to a customer", "vender un bono de sesiones a una clienta"),
        "service.grant.create",
        id="hub-1862-sell",
    ),
    pytest.param(
        "es",
        "¿qué abonos tiene Ana?",
        ("list a customer's session packs", "ver los bonos de una clienta"),
        "service.grant.list",
        id="hub-1862-list",
    ),
]


