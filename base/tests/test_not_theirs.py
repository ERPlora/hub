"""What the assistant knows of the actions of the apps on that the person's role does not let them do (hub#2720).

A turn offers only the person's tools (``base.assistant.tools.catalog``), so the model never knew that what was asked
exists and is not theirs: to a waiter whose role says «No» to voiding a sale, «Anula mi venta del café solo» got the
card of a full refund with a manager's approval; to an employee who may not cancel kitchen tickets, «cancela lo que
tenían en cocina» got the card of voiding the check's lines. Now the actions that the person's words, or the model's
searches, name before any tool of theirs, had they every permission, are named in the instructions with what each does,
and the model says that their role does not let them and who can, as the screen does. The tools a turn offers stay as
they were: nothing their role says no to is offered or found.
"""


from django.apps import apps
from django.utils import translation
from live import assistant as shared
from live.context import OperationContext
from live.operations import get

from base import assistant
from base.models import Membership
from base.permissions import access_for
from base.roles import APPROVAL, ON
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.tests.roles import a_role, held_by

__all__ = ["in_business_a"]

pytestmark = HUB_DB

VOID = "sale.sale.void"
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


def said_of(name: str, language: str = "es", who: dict[str, str] = A_MANAGER) -> str:
    """How the instructions name an action: its app as the person's menu says it, what it does and who can."""
    op = get(name)
    with translation.override(language):
        app = str(apps.get_app_config(op.app_label).verbose_name)
    return f"- «{app}»: {shared.description(op)} {who[language]}"


def offered(plan: dict) -> list[str]:
    return [tool["name"] for tool in plan["tools"]]


