"""The server's detector of internal codes (``internal_codes.py``): what it finds, and what a person reads that it lets
through."""

import pytest

from .internal_codes import internal_codes_in


@pytest.mark.parametrize(
    ("text", "found"),
    [
        ("«WhatsApp inbox» fixes «source» of «appointment.appointment.create»", ["appointment.appointment.create", "«source»"]),
        ("«Appointments» puts a condition on «input.by_customer»", ["input.by_customer"]),
        ("Give «on_behalf_of» a value", ["on_behalf_of"]),
        ("s4: It could not reach it", ["s4"]),
        ("Allow http:https://api.example.com", ["http:https://"]),
        ("Total of steps.s2.total", ["steps.s2.total"]),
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
