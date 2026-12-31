"""A customer cancels their booking by WhatsApp (WHATSAPP_INBOX-F22, F25): it waits for the yes of somebody of the team who
may cancel it, and they are told how it ended; end to end (``agent_talk``)."""

import datetime as dt

import pytest
from django.utils import timezone
from live.errors import Conflict, NotFound, PermissionDenied

from apps.appointment.tests.conftest import at, make_appointment, make_member, make_service, make_settings, next_weekday
from apps.customer.models import Customer
from apps.reservation.models import Reservation
from apps.reservation.tests.conftest import make_reservation
from apps.whatsapp_inbox.models.agent import Proposal
from apps.whatsapp_inbox.models.conversations import Conversation
from apps.whatsapp_inbox.tests.agent_talk import (
    CHAT,
    THANKS,
    door_takes,
    in_days,
    lucia,
    needs_attention,
    outbound,
    restaurant,
    told,
    writes,
)
from apps.whatsapp_inbox.tests.conftest import HUB_DB_COMMITTED, connect, ctx_for, run, send, system
from base.tests.agent_turns import error_told, results, said, wants

pytestmark = HUB_DB_COMMITTED

TABLE = "reservation.reservation.cancel"
APPOINTMENT = "appointment.appointment.cancel"
CHECKING = "Lo miro y te confirmo."


def a_table_of(card) -> Reservation:
    return make_reservation(date=in_days(3), time="21:00", customer_id=card.id, guest_name=card.name, party_size=4)


def asks_to_cancel(gateway, tick, name: str, booking) -> None:
    door_takes(gateway, 6)
    gateway.reply(CHAT, json=wants(name, {"id": str(booking.id), "reason": "She asked"}))
    gateway.reply(CHAT, json=said(CHECKING))
    writes("No podemos ir", 1)
    tick()


def answers(approve: bool, ctx=None):
    proposal = Proposal.objects.get()
    return run("whatsapp_inbox.proposal.answer", {"id": str(proposal.id), "approve": approve}, ctx or ctx_for("hub_owner"))


@pytest.fixture
def table():
    restaurant()
    return a_table_of(lucia())


def test_the_cancellation_waits_where_the_team_sees_it(gateway, tick, table):
    asks_to_cancel(gateway, tick, TABLE, table)

    table.refresh_from_db()
    assert table.status != "cancelled"
    assert "waiting" in results(gateway.sent(CHAT)[1])["call_1"]
    assert outbound() == [THANKS, CHECKING]
    conversation = Conversation.objects.get()
    [row] = run("whatsapp_inbox.proposal.list", {"conversation_id": str(conversation.id)}, ctx_for("hub_owner")).rows
    assert row.action == "Cancel a reservation" and "Lucía" in row.about and row.may_approve
    assert run("whatsapp_inbox.conversation.count_awaiting_reply").count == 1  # the bell
    assert not needs_attention()  # she can go on talking with the agent


def test_with_the_yes_it_is_cancelled_and_they_are_told(gateway, tick, table):
    asks_to_cancel(gateway, tick, TABLE, table)
    gateway.reply(CHAT, json=said("Hecho: tu mesa queda anulada."))

    assert answers(True).status == "done"
    assert outbound()[-1] == CHECKING  # the worker tells them, never the request of whoever answers
    tick()

    table.refresh_from_db()
    assert (table.status, table.cancellation_reason) == ("cancelled", "She asked")
    assert outbound()[-1] == "Hecho: tu mesa queda anulada."
    assert "the team said yes and it is done" in told(gateway.sent(CHAT)[-1])
    assert Proposal.objects.get().told_at is not None
    assert run("whatsapp_inbox.conversation.count_awaiting_reply").count == 0


def test_the_yes_is_answered_also_while_a_person_has_the_conversation(gateway, tick, table, make_user):
    asks_to_cancel(gateway, tick, TABLE, table)
    luis = ctx_for("hub_owner", actor=make_user("luis"))
    send({"id": str(Conversation.objects.get().id), "text": "Lo miro"}, luis)
    gateway.reply(CHAT, json=said("Anulada."))

    answers(True, luis)
    tick()

    assert outbound()[-1] == "Anulada."


def test_with_a_no_nothing_changes_and_the_conversation_is_the_team_s(gateway, tick, table):
    asks_to_cancel(gateway, tick, TABLE, table)

    assert answers(False).status == "refused"

    table.refresh_from_db()
    assert table.status != "cancelled" and needs_attention()
    assert len(gateway.sent(CHAT)) == 2


def test_nobody_answers_in_time(gateway, tick, table):
    asks_to_cancel(gateway, tick, TABLE, table)
    assert system("whatsapp_inbox.proposal.next_expiry").at == Proposal.objects.get().expires_at
    Proposal.objects.update(expires_at=timezone.now())

    assert system("whatsapp_inbox.proposal.expire_due").count == 1

    assert Proposal.objects.get().status == "expired" and needs_attention()
    with pytest.raises(Conflict):
        answers(True)


def test_it_is_answered_once(gateway, tick, table):
    asks_to_cancel(gateway, tick, TABLE, table)
    answers(False)

    with pytest.raises(Conflict):
        answers(True)
    table.refresh_from_db()
    assert table.status != "cancelled"


def test_a_change_that_does_not_exist_is_said():
    with pytest.raises(NotFound):
        run("whatsapp_inbox.proposal.answer", {"id": "0190a3b4-0000-7000-8000-000000000001", "approve": True})


def test_the_same_cancellation_waits_only_once(gateway, tick, table):
    asks_to_cancel(gateway, tick, TABLE, table)
    gateway.reply(CHAT, json=wants(TABLE, {"id": str(table.id)}))
    gateway.reply(CHAT, json=said("Ya lo estamos mirando."))
    writes("¿La has anulado?", 2)
    tick()

    assert error_told(gateway.sent(CHAT)[3]) == "whatsapp_inbox.already_waiting"
    assert "it waits for the yes of the team" in told(gateway.sent(CHAT)[2])
    assert Proposal.objects.count() == 1


def test_the_table_of_another_customer_never_waits_for_a_yes(gateway, tick):
    restaurant()
    lucia()
    marta = run("customer.customer.create", {"name": "Marta", "phone": "600999888"}, ctx_for("hub_owner"))
    asks_to_cancel(gateway, tick, TABLE, a_table_of(marta))

    assert error_told(gateway.sent(CHAT)[1]) == "whatsapp_inbox.only_this_customer"
    assert Proposal.objects.count() == 0


def test_an_appointment_takes_the_yes_of_whoever_may_cancel_anybody_s(gateway, tick):
    connect()
    hers = make_appointment(
        Customer.objects.get(pk=lucia().id), make_member("Bea", "Ruiz"), [make_service("Haircut")], at(next_weekday(0), "10:00")
    )
    asks_to_cancel(gateway, tick, APPOINTMENT, hers)
    with pytest.raises(PermissionDenied):
        answers(True, ctx_for("hub_employee"))
    gateway.reply(CHAT, json=said("Tu cita queda anulada."))

    answers(True)
    tick()

    hers.refresh_from_db()
    assert (hers.status, hers.cancelled_by_customer) == ("cancelled", True)
    assert outbound()[-1] == "Tu cita queda anulada."


def test_out_of_the_salon_s_time_the_appointment_stays_and_she_is_told(gateway, tick):
    connect()
    make_settings(cancellation_notice_hours=24 * 365)
    hers = make_appointment(
        Customer.objects.get(pk=lucia().id), make_member("Bea", "Ruiz"), [make_service("Haircut")], at(next_weekday(0), "10:00")
    )
    asks_to_cancel(gateway, tick, APPOINTMENT, hers)
    gateway.reply(CHAT, json=said("Ya no se puede anular por aquí."))

    assert answers(True).status == "failed"
    tick()

    hers.refresh_from_db()
    assert hers.status == "confirmed"
    assert "appointment.cancellation_notice_required" in told(gateway.sent(CHAT)[-1])
    assert outbound()[-1] == "Ya no se puede anular por aquí."
    assert dt.timedelta(0) < timezone.now() - Proposal.objects.get().told_at
