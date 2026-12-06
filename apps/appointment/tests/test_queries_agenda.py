"""The agenda the booking rules judge."""

from apps.appointment.queries.agenda import load_agenda

from .conftest import HUB_DB, MONDAY, at, ctx_for, make_appointment, make_block, with_margin, with_processing

pytestmark = HUB_DB


def test_a_professionals_agenda_holds_theirs_and_the_business_alone_only_its_own(salon):
    make_block(at(MONDAY, "08:00"), at(MONDAY, "09:00"), title="Meeting")
    make_block(at(MONDAY, "10:00"), at(MONDAY, "11:00"), member=salon.ana, title="Doctor")
    make_appointment(salon.lucia, salon.ana, [salon.cut], at(MONDAY, "12:00"), number="APT-ANA")
    make_appointment(salon.lucia, salon.bea, [salon.cut], at(MONDAY, "12:00"), number="APT-BEA")
    theirs = load_agenda(ctx_for(), salon.ana, MONDAY, MONDAY)
    assert sorted(block.label for block in theirs.blocks) == ["Doctor", "Meeting"]
    assert [period.label for period in theirs.busy] == ["APT-ANA Lucía Pérez"]
    alone = load_agenda(ctx_for(), None, MONDAY, MONDAY)
    assert ([block.label for block in alone.blocks], alone.busy, alone.staff) == (["Meeting"], [], None)


def test_each_appointment_keeps_the_largest_margin_its_services_have_today(salon):
    with_margin(salon.cut, 10)
    with_margin(salon.colour, 15)
    make_appointment(salon.lucia, salon.ana, [salon.cut, salon.colour], at(MONDAY, "10:00"))
    make_appointment(salon.lucia, salon.ana, [salon.cut], at(MONDAY, "12:00"))
    make_appointment(salon.lucia, salon.ana, [salon.colour], at(MONDAY, "14:00"))
    with_margin(salon.cut, 5)
    make_appointment(salon.lucia, salon.ana, [], at(MONDAY, "16:00"), duration=30)
    assert [period.margin for period in load_agenda(ctx_for(), salon.ana, MONDAY, MONDAY).busy] == [15, 5, 15, 0]


def test_each_appointment_frees_the_processing_time_it_was_booked_with(salon):
    with_processing(salon.colour, 30, 15)
    make_appointment(salon.lucia, salon.ana, [salon.cut, salon.colour], at(MONDAY, "10:00"))
    make_appointment(salon.lucia, salon.ana, [salon.cut], at(MONDAY, "12:00"))
    with_processing(salon.colour, 0)
    make_appointment(salon.lucia, salon.ana, [salon.colour], at(MONDAY, "14:00"))
    with_processing(salon.colour, 20)
    busy = load_agenda(ctx_for(), salon.ana, MONDAY, MONDAY).busy
    assert [period.processing for period in busy] == [((45, 30),), (), ()]
