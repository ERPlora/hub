"""What the assistant knows of the business's apps that are not on (hub#2178).

Asked for what an app that is off does, the model was offered none of its tools and was never told the app existed: to
«quiero gestionar reservas» it answered it could not; asked for the salon's opening hours with Schedules off, it read
the staff's working hours; asked to start the online booking page with Online booking off, it turned off the automatic
confirmation of Appointments and said the page was running. Now an app not on whose name the person's words say, or the
model's searches, is named in the instructions with its state and what it is for, as ``base.app.get`` reads it, when it
has a tool among the places a turn gives with every app on; whoever may turn apps on is offered ``base.app.enable``,
whose card asks before it does. What the apps on already do names nothing and adds no tool. The app's own tools stay
out of the turn until it is on (``base.assistant.tools.catalog``), and every tool the turn offered keeps its place.

Told the app off did it only if none of its tools did, the model judged its own did: with Reservations off and Online
booking on, «quiero gestionar reservas» listed the online bookings; asked for the salon's hours with Schedules off, it
read the staff's. Now an app off that does it is what the model tells, and a name an app on shares asks which one.
"""

import dataclasses

from live import assistant as shared
from live.context import OperationContext
from live.operations import get

from base.permissions import access_for
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.tests.assistant_context import owner_of_a
from base.tests.test_app_activation import set_rows

__all__ = ["in_business_a"]

pytestmark = HUB_DB

ENABLE = "base.app.enable"
#: A hair salon just born with Services: what Services needs comes along with it, every other app is off.
SALON = {"service": "on*", "tax": "on", "staff": "on", "customer": "on"}
#: The same salon with Appointments on, and what it needs.
WITH_APPOINTMENTS = {**SALON, "appointment": "on*", "schedule": "on"}

HOURS = (
    "¿Qué horario tengo puesto en la peluquería? Si es el que viene de serie, déjalo confirmado, que de momento nos "
    "vale."
)
ONLINE = (
    "Quiero que las clientas puedan pedir cita desde el móvil. Ponme en marcha la página de reservas, pero que las "
    "citas me lleguen para confirmarlas yo."
)
#: What a person said, the apps on in the business, and the app off that does what was asked.
REPORTED = [
    ("es", "quiero gestionar reservas", SALON, "reservation"),
    ("es", "apunta una cita", SALON, "appointment"),
    ("en", "I want to manage reservations", SALON, "reservation"),
    ("en", "book an appointment", SALON, "appointment"),
    ("es", HOURS, SALON, "schedule"),
    ("es", ONLINE, WITH_APPOINTMENTS, "online_booking"),
]
IDS = ["reservas", "cita", "reservations", "appointment", "hours", "online-booking"]
#: A restaurant with what it uses every day on, and Reservations, Appointments, Price Lists and the rest off.
RESTAURANT = {
    label: "on"
    for label in ("sale", "table", "kitchen", "inventory", "cash_register", "invoice", "verifactu",
                  "customer", "tax", "printing", "modifier", "staff", "schedule")
}
#: What a business asks every day of the apps it has on: no app off is named nor any switch offered. The prices are of
#: Services or of the products («precio» is a word of Price Lists too, which stays off).
DAILY = [
    *((SALON, said) for said in (
        "gracias", "hola", "¿cuántos servicios tengo?", "crea el servicio Corte de pelo a 15 €",
        "da de alta a la clienta Ana López", "¿qué empleados tengo?", "¿cómo se llama mi negocio?",
        "añade a Marta como empleada", "¿qué IVA tienen mis servicios?", "sube el precio del tinte a 40 €",
        "borra el servicio Peinado", "cambia el precio del corte a 18 €", "¿qué clientas tengo?",
        "pon a Laura en el servicio de mechas", "apúntale el teléfono 600123123 a Ana",
    )),
    *((RESTAURANT, said) for said in (
        "¿cuánto vendí hoy?", "abre la mesa 4", "añade dos cafés a la mesa 2", "sube un 5 % las bebidas",
        "da de alta la tónica a 2,50 €", "cambia el precio del café a 1,50 €", "¿qué mesas están libres?",
        "¿a qué hora abrimos el sábado?", "¿qué camareros tengo?", "pon la hamburguesa agotada",
    )),
]
#: How the instructions say the apps named, and what the model does with them, to whoever may turn apps on and to
#: anyone else.
HEADER = "Apps not on whose tools would do what was asked (their tools are yours only once the app is on):"
TURN_ON = (
    " Off: in the answer that says so, turn it on with `base__app__enable`: its card is where the person says yes,"
    " never a question in your text; once it is on, go on with what they asked. Blocked: a paid app the business"
    " has no right to, bought on erplora.com. Creating: on in a moment. Failed: it is tried again in Apps."
)


def read_app(context, app: str) -> dict:
    """The app as the assistant reads it (``base.app.get``), in the person's language."""
    op = get("base.app.get")
    return op(context, op.input(app=app)).model_dump(mode="json")


def offered(plan: dict) -> list[str]:
    return [tool["name"] for tool in plan["tools"]]


def of_app(names: list[str], label: str) -> list[str]:
    return [name for name in names if name.startswith(f"{label}{shared.SEPARATOR}")]


def person(make_user, role: str, language: str = "es") -> OperationContext:
    member = make_user(f"p-{role}", host=A.key, role=role)
    return OperationContext(scope=A, actor=member, permissions=access_for(member, A), language=language)


def test_reading_an_app_says_what_it_is_for_in_the_persons_language(make_user):
    """What the Apps screen says of each app (its ``summary``), so the model tells it as the screen does."""
    set_rows(**SALON)
    owner = owner_of_a(make_user, "es")
    app = read_app(owner, "schedule")
    assert (app["name"], app["state"]) == ("Horarios", "off")
    assert app["summary"].startswith("Tu horario de apertura")
    assert read_app(dataclasses.replace(owner, language="en"), "schedule")["summary"].startswith("Your opening hours")


