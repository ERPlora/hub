"""What the assistant knows of the actions of the apps on that the person's role does not let them do (hub#2720).

A turn offers only the person's tools (``base.assistant.tools.catalog``), so the model never knew that what was asked
exists and is not theirs: to a waiter whose role says «No» to voiding a sale, «Anula mi venta del café solo» got the
card of a full refund with a manager's approval; to an employee who may not cancel kitchen tickets, «cancela lo que
tenían en cocina» got the card of voiding the check's lines. Now the actions that the person's words, or the model's
searches, name before any tool of theirs, had they every permission, are named in the instructions with what each does,
and the model says that their role does not let them and who can, as the screen does. The tools a turn offers stay as
they were: nothing their role says no to is offered or found.
"""

import dataclasses
import itertools

import pytest
from django.apps import apps
from django.utils import translation
from live import assistant as shared
from live.context import OperationContext
from live.operations import get

from base import assistant
from base.models import Membership
from base.permissions import access_for
from base.roles import APPROVAL, OFF, ON
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.tests.assistant_context import owner_of_a, ranked_in
from base.tests.roles import a_role, held_by
from base.tests.test_apps_not_on import person
from base.tests.test_assistant_tool_search import turn, user
from base.tests.test_services_assistant import asked, call

__all__ = ["in_business_a"]

pytestmark = HUB_DB

VOID = "sale.sale.void"
CANCEL_TICKET = "kitchen.ticket.cancel"
CREATE_PRODUCT = "inventory.product.create"
ALWAYS = assistant.relevance.ALWAYS
#: The QA's words, whole, as the waiter said them twice.
VOIDED = "Anula mi venta del café solo, que me he equivocado."
LEFT = "Los de la mesa 2 se han ido sin tomar nada, cancela lo que tenían en cocina."
#: What an employee does every day with tools of theirs, or says asking for no action: no action is named and the turn
#: offers what it offered.
DAILY = (
    "hola",
    "gracias",
    "¿cuánto vendí hoy?",
    "abre la mesa 4",
    "¿qué mesas están libres?",
    "cobra la mesa 2 con tarjeta",
    "ficha mi entrada",
    "¿qué citas tengo mañana?",
    "da de alta a la clienta Ana López",
    "imprime el ticket de la última venta",
    "abre la caja con 100 euros",
    "cierra la caja",
    "añade una propina de 2 euros",
    "devuelve la última venta",
    "pásame la mesa 3 a la 5",
)


def waiter(make_user, void: str, language: str = "es") -> OperationContext:
    """The QA's «Camarero QA»: a copy of Employee whose role says ``void`` to voiding a sale and leaves refunds to a
    manager's approval."""
    member = make_user("eva", host=A.key, role=Membership.Role.EMPLOYEE)
    states = {"base__view_home": ON, "sale__view_sale": ON, "sale__add_sale": ON, "sale__take_payment": ON}
    held_by(member, a_role("Camarero QA", **states, sale__void_sale=void, sale__refund_sale=APPROVAL))
    return OperationContext(scope=A, actor=member, permissions=access_for(member, A), language=language)


A_MANAGER = {"es": "Who can: a «Encargado» or the «Propietario».", "en": "Who can: a «Manager» or the «Owner»."}
WHO_RUNS_IT = {"es": "Who can: the «Propietario» or an «Administrador»."}


def said_of(name: str, language: str = "es", who: dict[str, str] = A_MANAGER) -> str:
    """How the instructions name an action: its app as the person's menu says it, what it does and who can."""
    op = get(name)
    with translation.override(language):
        app = str(apps.get_app_config(op.app_label).verbose_name)
    return f"- «{app}»: {shared.description(op)} {who[language]}"


def offered(plan: dict) -> list[str]:
    return [tool["name"] for tool in plan["tools"]]


def told(plan: dict) -> list[str]:
    """The lines of the block that names the actions not theirs, from its header to what the model does with them."""
    after = plan["instructions"].partition(assistant.not_theirs.HEADER)[2]
    return after.partition("\n\n")[0].strip("\n").split("\n")


@pytest.mark.parametrize(
    ("language", "said"), [("es", VOIDED), ("en", "Void my last sale, I charged it twice.")], ids=["es", "en"]
)
def test_a_void_the_role_says_no_to_is_named_with_who_can_and_never_offered(make_user, language, said):
    context = waiter(make_user, OFF, language)
    plan = turn(context, user(said))
    lines = told(plan)
    assert lines[0] == said_of(VOID, language)
    assert lines[-1] == assistant.not_theirs.RULE
    assert shared.tool_name(VOID) not in offered(plan)
    assert shared.tool_name(VOID) not in plan["instructions"]


def test_with_the_void_left_to_a_manager_nothing_is_named_and_the_void_is_offered(make_user):
    """Positive control: the role that lets a manager approve it offers it, and names nothing."""
    plan = turn(waiter(make_user, APPROVAL), user(VOIDED))
    assert assistant.not_theirs.HEADER not in plan["instructions"]
    assert shared.tool_name(VOID) in offered(plan)


def test_cancelling_a_kitchen_ticket_an_employee_may_not_is_named(make_user):
    context = person(make_user, Membership.Role.EMPLOYEE)
    assert CANCEL_TICKET not in assistant.tools.catalog(context)  # the case reported: not theirs
    plan = turn(context, user(LEFT))
    assert told(plan)[0] == said_of(CANCEL_TICKET)
    assert shared.tool_name(CANCEL_TICKET) not in offered(plan)


@pytest.mark.parametrize("said", [VOIDED, LEFT])
def test_the_owner_holds_every_action_and_is_told_none(make_user, said):
    plan = turn(owner_of_a(make_user, "es"), user(said))
    assert assistant.not_theirs.HEADER not in plan["instructions"]


@pytest.mark.parametrize("said", DAILY)
def test_what_an_employee_may_do_names_nothing_and_offers_the_same_tools(make_user, said):
    context = person(make_user, Membership.Role.EMPLOYEE)
    plan = turn(context, user(said))
    assert assistant.not_theirs.HEADER not in plan["instructions"]
    tools = assistant.tools.catalog(context)
    ranked = [shared.tool_name(op.name) for op in assistant.relevance.relevant(tools, [said], "es")]
    assert ranked_in(plan) == ranked


def test_who_can_goes_by_the_role_above_theirs(make_user):
    """The accountancy firm only reads: what it asks to change is done by the owner or an administrator."""
    plan = turn(person(make_user, Membership.Role.ACCOUNTANT), user("crea el producto Café con leche a 2 euros"))
    assert said_of(CREATE_PRODUCT, who=WHO_RUNS_IT) in told(plan)


def test_what_only_who_administers_the_business_may_do_is_never_sent_to_a_manager(make_user):
    """Asked by an employee to turn an app on, it sent them to «un gestor» or «un gerente»: a manager may not either."""
    plan = turn(person(make_user, Membership.Role.EMPLOYEE), user("Activa la app Pedidos de venta"))
    named = [line for line in told(plan) if line.startswith(f"- «Apps»: {shared.description(get('base.app.enable'))}")]
    assert [line.endswith(WHO_RUNS_IT["es"]) for line in named] == [True]


def test_what_a_manager_may_do_is_said_theirs_by_the_name_of_the_screens(make_user):
    plan = turn(person(make_user, Membership.Role.EMPLOYEE), user("Quiero borrar el producto Flan casero"))
    assert said_of("inventory.product.delete") in told(plan)


def test_at_most_three_actions_are_named_the_best_first(make_user):
    """Words that name many actions not theirs name the first three: enough to say which it is, and each one more costs
    tokens in every call of the request."""
    context = person(make_user, Membership.Role.ACCOUNTANT)
    said = "crea el producto Café con leche a 2 euros"
    every = assistant.tools.catalog(dataclasses.replace(context, permissions=frozenset({"*"})))
    mine = {*assistant.tools.catalog(context), *ALWAYS, assistant.relevance.FIND_TOOLS}
    ranked = [op.name for op in assistant.relevance.relevant(every, [said], "es") if op.name not in ALWAYS]
    leading = itertools.takewhile(lambda name: name not in mine, ranked)
    first = [name for name in leading if "create" in name.rsplit(".", 1)[1].split("_")]
    assert len(first) > 3  # positive control: more than three creates not theirs rank before any tool of theirs
    assert told(turn(context, user(said)))[:-1] == [said_of(name, who=WHO_RUNS_IT) for name in first[:3]]


def test_an_action_the_models_search_finds_is_named_in_the_round_that_follows(make_user):
    """Words that do not name the void leave it unsaid; the task the model searched for names it, as the search brings
    the tools it finds to the next round."""
    context = waiter(make_user, OFF)
    said = user("me he equivocado con lo del café solo, arréglalo")
    assert assistant.not_theirs.HEADER not in turn(context, said)["instructions"]  # positive control
    search = call("base.assistant.find_tools", {"query": "anular venta cobrada"}, "s1")
    plan = turn(context, said, asked(search), {"role": "tool", "tool_call_id": "s1", "content": "{}"})
    assert told(plan)[0] == said_of(VOID)
