"""What the shared inboxes tell a person about their conversations, as the WhatsApp and the email inboxes both do: the
conversations somebody else gave them (since an instant, for the device), and whose new messages they hear — an
unassigned conversation, or theirs with the message come after it became theirs. Proven on the WhatsApp inbox's
conversations, which carry the same fields as the email inbox's."""

import datetime as dt

from apps.whatsapp_inbox.models.conversations import Conversation
from base.inbox_notices import NOTICES_WINDOW, given_by_another, given_since, hears_new_messages
from base.models import HubUser
from base.tenancy.tests.business import HUB_DB, in_business_a

__all__ = ["in_business_a"]

pytestmark = HUB_DB

NOW = dt.datetime(2026, 10, 15, 10, 0, tzinfo=dt.UTC)


def ago(minutes: int) -> dt.datetime:
    return NOW - dt.timedelta(minutes=minutes)


def chat(phone: str, **fields) -> Conversation:
    return Conversation.objects.create(phone=phone, **fields)


def phones(condition) -> list[str]:
    return sorted(Conversation.objects.filter(condition).values_list("phone", flat=True))


def test_what_somebody_else_gave_a_person_never_what_they_took_themselves():
    luis, marta = HubUser.objects.create(username="luis"), HubUser.objects.create(username="marta")
    chat("+34600000001", assigned_to=luis, assigned_by=marta, assigned_at=ago(5))
    chat("+34600000002", assigned_to=luis, assigned_by=luis, assigned_at=ago(5))
    # Given by an API key or the system, or before anybody wrote down who gave it: somebody else.
    chat("+34600000003", assigned_to=luis, assigned_at=ago(5))
    chat("+34600000004", assigned_to=marta, assigned_by=luis, assigned_at=ago(5))
    chat("+34600000005")

    assert phones(given_by_another(luis.pk)) == ["+34600000001", "+34600000003"]
    assert phones(given_by_another(None)) == []


def test_the_device_hears_only_what_was_given_since_its_instant():
    luis, marta = HubUser.objects.create(username="luis"), HubUser.objects.create(username="marta")
    chat("+34600000001", assigned_to=luis, assigned_by=marta, assigned_at=ago(5))
    chat("+34600000002", assigned_to=luis, assigned_by=marta, assigned_at=ago(25 * 60))
    chat("+34600000003", assigned_to=luis, assigned_by=marta)

    assert phones(given_since(luis.pk, NOW - NOTICES_WINDOW)) == ["+34600000001"]
    assert phones(given_since(None, NOW - NOTICES_WINDOW)) == []


def test_new_messages_are_heard_of_an_unassigned_conversation_or_ones_own_since_it_became_theirs():
    luis, marta = HubUser.objects.create(username="luis"), HubUser.objects.create(username="marta")
    chat("+34600000001", last_inbound_at=ago(5))
    chat("+34600000002", assigned_to=luis, assigned_by=marta, assigned_at=ago(10), last_inbound_at=ago(5))
    # Written before it was given to Luis: the assignment's own notice told him.
    chat("+34600000003", assigned_to=luis, assigned_by=marta, assigned_at=ago(5), last_inbound_at=ago(10))
    # Assigned before anybody wrote down when.
    chat("+34600000004", assigned_to=luis, last_inbound_at=ago(5))
    chat("+34600000005", assigned_to=marta, assigned_at=ago(10), last_inbound_at=ago(5))

    assert phones(hears_new_messages(luis.pk, "last_inbound_at")) == ["+34600000001", "+34600000002", "+34600000004"]
    # Nobody behind the request (an API key, an automation): nobody's assignment to respect, so every conversation.
    assert phones(hears_new_messages(None, "last_inbound_at")) == [f"+3460000000{n}" for n in range(1, 6)]

