"""The server's detector of internal codes (``internal_codes.py``): what it finds, and what a person reads that it lets
through."""

import pytest

from django.utils import translation

from .conftest import HUB_DB
from .internal_codes import internal_codes_in

#: The payment methods an event lists are the business's own.
pytestmark = HUB_DB


@pytest.mark.parametrize(
    ("text", "found"),
    [
        ("«WhatsApp inbox» fixes «source» of «appointment.appointment.create»", ["appointment.appointment.create", "«source»"]),
        ("«Appointments» puts a condition on «input.by_customer»", ["input.by_customer"]),
        ("Give «on_behalf_of» a value", ["on_behalf_of"]),
        ("s4: It could not reach it", ["s4"]),
        ("Allow http:https://api.example.com", ["http:https://"]),
        ("Total of steps.s2.total", ["steps.s2.total"]),
        ("It comes from an earlier step: Steps.s1.name, Input.total", ["Steps.s1.name", "Input.total"]),
        ("Step 1 reads «secret.SHOP_TOKEN»: a secret only goes in a call", ["secret.SHOP_TOKEN"]),
        ("«Find customers › Active» · true", ["true"]),
        ("Activo: false · Prioridad: Alta", ["false"]),
    ],
)
def test_it_finds_an_internal_name(text, found):
    assert internal_codes_in(text) == found


def test_it_lets_through_what_a_person_reads():
    said = "«WhatsApp inbox» fixes «Customer» of «Book an appointment» · Call api.example.com · 12,50 € · Step 4 · Active: Yes · untrue"
    assert internal_codes_in(said) == []
    # What to write in its place, between braces, is no name on view but the way to write one.
    assert internal_codes_in("save it in «Secrets» and write {{secret.NAME}} in its place") == []


@pytest.mark.parametrize(
    ("text", "found"),
    [
        ("Tipo de documento p. ej. invoice", ["invoice"]),
        ("Document type e.g. ticket", ["ticket"]),
        ("Nombre de la forma de pago p. ej. Card", ["Card"]),
        ("Dirección igual a inbound; Origen distinto de live", ["inbound", "live"]),
        ("Prioridad uno de Alta, high", ["high"]),
        ("Tipo de documento p. ej. Factura · Nombre de la forma de pago p. ej. Tarjeta · Cliente p. ej. Ticket Point SL", []),
    ],
)
def test_it_finds_a_value_of_a_list_said_as_it_is_kept(text, found):
    """hub#3340: beside a datum or in a comparison, a value an action takes or an event brings goes by its words."""
    with translation.override("es"):
        assert internal_codes_in(text) == found


def test_a_value_that_is_its_own_word_is_what_the_screen_says():
    with translation.override("en"):
        assert internal_codes_in("Payment method name e.g. Card") == []
