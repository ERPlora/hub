"""What the shared inboxes (WhatsApp and email) tell a person about their conversations: the filters their bell counters
and device notices share. Each works on a conversation with ``assigned_to``, ``assigned_by`` and ``assigned_at``;
``person_id`` is the caller's ``base.HubUser`` id, ``None`` when no person is behind the request."""

import datetime as dt
from uuid import UUID

from django.db.models import F, Q

#: How far back a device notice goes when nobody says: the shell tells each row once, as it comes.
NOTICES_WINDOW = dt.timedelta(hours=24)

_NONE = Q(pk__in=[])


def given_by_another(person_id: UUID | None) -> Q:
    """The conversations somebody else assigned to the person (an API key or the system too), never one they took."""
    if person_id is None:
        return _NONE
    return Q(assigned_to_id=person_id) & ~Q(assigned_by_id=person_id)


def given_since(person_id: UUID | None, since: dt.datetime) -> Q:
    """``given_by_another``, assigned from ``since`` on: what the device tells, once per assignment."""
    return given_by_another(person_id) & Q(assigned_at__gte=since)


def hears_new_messages(person_id: UUID | None, arrived: str) -> Q:
    """Whose new messages the person is told of: an unassigned conversation, or theirs with the customer's last message
    ``arrived`` (the field or alias of when the Hub got it) after it became theirs (what came before, the assignment's own
    notice told). With no person behind (an API key, an automation) there is no assignment to respect: all of them."""
    if person_id is None:
        return Q()
    since_theirs = Q(assigned_at__isnull=True) | Q(**{f"{arrived}__gt": F("assigned_at")})
    return Q(assigned_to__isnull=True) | (Q(assigned_to_id=person_id) & since_theirs)
