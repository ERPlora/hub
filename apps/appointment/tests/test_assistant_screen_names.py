"""What each notice of the appointments says happened reaches the assistant's model in words, «Reservada» or
«Cancelada», never by the code «booked» or «cancelled»."""

from base.tests.screen_read import read_as


def test_each_notice_reaches_the_model_by_what_happened_in_words():
    rows = {"rows": [{"kind": "booked"}, {"kind": "cancelled"}]}
    assert read_as("appointment.appointment.notices", rows, "es") == {"rows": [{"kind": "Reservada"}, {"kind": "Cancelada"}]}
