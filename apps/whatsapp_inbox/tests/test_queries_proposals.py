"""What waits for the yes of somebody of the team, as the inbox shows it to each person, and what the agent hears of what
it proposed."""

import datetime as dt
from uuid import uuid4

import pytest
from django.utils import timezone
from live.context import OperationContext
from live.errors import NotFound, PermissionDenied

from apps.reservation.tests.conftest import make_reservation
from apps.whatsapp_inbox.models.agent import Proposal
from apps.whatsapp_inbox.models.conversations import Conversation
from apps.whatsapp_inbox.queries.proposals import MOST, SINCE, stands
from apps.whatsapp_inbox.tests.agent_talk import in_days
from apps.whatsapp_inbox.tests.conftest import A, HUB_DB, run

pytestmark = HUB_DB

CANCEL = "reservation.reservation.cancel"
SEES = {"whatsapp_inbox.view"}


def reader(*more: str) -> OperationContext:
    return OperationContext(scope=A, actor="tester", permissions=frozenset(SEES | set(more)), language="es")


@pytest.fixture
def conversation() -> Conversation:
    return Conversation.objects.create(phone="+34600111222")


def proposal(conversation, **fields) -> Proposal:
    values = {"asks": "team", "operation": CANCEL, "arguments": {"id": str(uuid4())}}
    values["expires_at"] = timezone.now() + dt.timedelta(hours=1)
    return Proposal.objects.create(conversation=conversation, **values | fields)


def shown(conversation, ctx) -> list:
    return run("whatsapp_inbox.proposal.list", {"conversation_id": str(conversation.id)}, ctx).rows


def test_each_person_sees_what_their_permissions_let_them(conversation):
    booking = make_reservation(date=in_days(3), time="21:00", guest_name="Lucía Pérez", party_size=4)
    proposal(conversation, arguments={"id": str(booking.id)})

    [mine] = shown(conversation, reader("reservation.view_reservation", "reservation.change_reservation"))
    assert (mine.action, mine.may_approve) == ("Anular una reserva", True) and "Lucía" in mine.about

    [theirs] = shown(conversation, reader())
    assert (theirs.about, theirs.may_approve) == ("", False)
    with pytest.raises(PermissionDenied):
        shown(conversation, OperationContext(scope=A, actor="tester", permissions=frozenset(), language="es"))


def test_only_what_waits_for_the_team_in_that_conversation_is_shown(conversation):
    other = Conversation.objects.create(phone="+34600999888")
    waits = proposal(conversation)
    proposal(other)
    proposal(conversation, asks="customer", operation="sales_order.order.create")
    proposal(conversation, status="refused")
    proposal(conversation, expires_at=timezone.now())

    assert [row.id for row in shown(conversation, reader())] == [waits.id]


def test_the_agent_hears_how_each_one_stands_the_oldest_first(conversation):
    proposal(conversation, status="refused")
    proposal(conversation, asks="customer", operation="sales_order.order.create", total="12.00 EUR")
    proposal(conversation, asks="customer", status="replaced")

    refused, order = stands(conversation.id).splitlines()

    assert CANCEL in refused and "the team said no" in refused
    assert "total 12.00 EUR" in order and "waits for the customer's yes" in order


def test_the_agent_hears_of_the_latest_ones_only(conversation):
    for _ in range(MOST + 1):
        proposal(conversation)
    assert len(stands(conversation.id).splitlines()) == MOST
    Proposal.objects.update(created_at=timezone.now() - SINCE - dt.timedelta(minutes=1))
    assert stands(conversation.id) == ""


def test_one_is_named_by_its_booking_for_the_card_that_answers_it(conversation):
    booking = make_reservation(date=in_days(3), time="21:00", guest_name="Lucía Pérez", party_size=4)
    waits = proposal(conversation, arguments={"id": str(booking.id)})
    order = proposal(conversation, asks="customer", operation="sales_order.order.create")

    def read(one: Proposal):
        return run("whatsapp_inbox.proposal.get", {"id": str(one.id)}, reader("reservation.view_reservation"))

    assert "Lucía" in read(waits).about
    with pytest.raises(NotFound):
        read(order)
