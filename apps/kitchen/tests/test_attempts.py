"""A ticket by hand sent twice by the same attempt (KITCHEN-F23): the answer of the first was lost on its way, and the
window sends it again with its key. The retry gets the ticket the first made: the kitchen cooks it once, it takes one
number of the day and goes to paper once."""

import pytest
from live.errors import Conflict, NotFound
from live.models import OutboxEvent

from apps.kitchen.models.history import LogEntry
from apps.kitchen.models.tickets import Ticket, TicketItem
from apps.printing.models import PrintJob
from base.tests.sent_twice import sent_twice

from .conftest import HUB_DB, run

pytestmark = HUB_DB
KEY = "attempt-0190c5a0-0003"


def create(**more):
    return run("kitchen.ticket.create", {"label": "Staff", "items": [{"name": "Toast", "quantity": "2"}], **more})


def test_a_ticket_created_again_by_the_same_attempt_is_created_once(printers):
    first, again = sent_twice("kitchen.ticket.create", create, KEY)
    assert (again.id, again.number, again.label) == (first.id, first.number, "Staff")
    assert (Ticket.objects.count(), TicketItem.objects.count(), LogEntry.objects.count()) == (1, 1, 1)
    assert OutboxEvent.objects.filter(name="kitchen.ticket.created").count() == 1
    assert PrintJob.objects.filter(document_type="kitchen_order").count() == 1


def test_a_ticket_created_again_takes_no_number_of_the_day():
    first = create(attempt_key=KEY)
    create(attempt_key=KEY)
    following = create()
    assert following.number[-4:] == f"{int(first.number[-4:]) + 1:04d}"


def test_a_ticket_without_a_key_or_with_another_is_another_ticket():
    create(attempt_key=KEY)
    create(attempt_key=f"{KEY}-other")
    create()
    assert Ticket.objects.count() == 3


def test_a_ticket_deleted_since_is_not_created_a_second_time():
    first = create(attempt_key=KEY)
    run("kitchen.ticket.delete", {"ticket_id": str(first.id)})
    with pytest.raises(NotFound):
        create(attempt_key=KEY)
    assert Ticket.objects.count() == 1


def test_the_key_with_other_content_is_refused_naming_the_ticket_made():
    first = create(attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        create(label="Table 4", attempt_key=KEY)
    assert refused.value.code == "kitchen.attempt_key_reused"
    assert refused.value.message == (
        f"Ticket {first.number} was already created, as it was before your latest changes. Find it in Tickets: "
        "creating it again sends another one to the kitchen."
    )
    assert Ticket.objects.count() == 1
