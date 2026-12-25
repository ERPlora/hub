"""Who a shared inbox's conversation goes to, as the WhatsApp and the email inboxes both assign: the person a request
names among the business's team, whether the caller may give it to them, and the giving, which writes down who gave
it and when."""

import datetime as dt
from collections.abc import Callable
from typing import Any
from uuid import UUID

from django.db.models import Q, QuerySet
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload, PermissionDenied

from base.models import HubUser
from base.queries.people import by_shown_name, hub_user_of, team, team_name, team_name_at
from base.services.sessions import acting_hub_user

ALREADY_ASSIGNED = _("This conversation is already with %(name)s.")
ONLY_YOURSELF = _("You may only assign conversations to yourself.")
NOBODY_CALLED = _("Nobody in this business is called “%(reference)s”.")
SEVERAL_CALLED = _("Several people match “%(reference)s”: choose one from the list.")
NOT_IN_BUSINESS = _("That person does not work in this business.")
NOT_A_PERSON = _("Only a person can be assigned a conversation.")

#: How «me» is found: the caller's own person in the business's database, or ``None`` when there is no person.
Caller = Callable[[OperationContext], HubUser | None]


def _refused(message: Any) -> InvalidPayload:
    text = str(message)
    return InvalidPayload(text, fields={"assignee": text})


def _me(ctx: OperationContext, people: QuerySet[HubUser], caller: Caller) -> HubUser:
    me = caller(ctx)
    if me is None:
        raise _refused(NOT_A_PERSON)
    person = people.filter(pk=me.pk).first()
    if person is None:
        raise _refused(NOT_IN_BUSINESS)
    return person


def _named(people: QuerySet[HubUser], reference: str) -> HubUser:
    """The one person called ``reference``: the name a colleague reads («My profile», else their Staff record,
    else the account's) or its first word, the username or the email."""
    matches = list(
        people.filter(
            Q(username__iexact=reference)
            | Q(email__iexact=reference)
            | Q(own_name__iexact=reference)
            | Q(own_name__istartswith=f"{reference} ")
            | Q(staff_name__iexact=reference)
            | Q(staff_name__istartswith=f"{reference} ")
            | Q(name__iexact=reference)
            | Q(name__istartswith=f"{reference} ")
        ).order_by("id")[:2]
    )
    if not matches:
        raise _refused(NOBODY_CALLED % {"reference": reference})
    if len(matches) > 1:
        raise _refused(SEVERAL_CALLED % {"reference": reference})
    return matches[0]


def assignee(
    ctx: OperationContext,
    *,
    assignee_id: UUID | None,
    reference: str | None,
    unassign: bool,
    caller: Caller = acting_hub_user,
) -> HubUser | None:
    """The person of the business's team a request names (by id, «me» or as a colleague calls them), or ``None`` to
    unassign; ``InvalidPayload`` on ``assignee`` when it names nobody of the team, or several people. ``caller`` finds
    «me»: a write makes the caller's row when their session came before it (``acting_hub_user``); a read, which runs
    READ ONLY, passes ``hub_user_of``, which makes nobody."""
    if unassign:
        return None
    people = by_shown_name(team(ctx))
    if assignee_id is not None:
        person = people.filter(pk=assignee_id).first()
        if person is None:
            raise _refused(NOT_IN_BUSINESS)
        return person
    text = (reference or "").strip()
    if text.lower() == "me":
        return _me(ctx, people, caller)
    return _named(people, text)


def said_assignee(ctx: OperationContext, assignee_id: UUID | None, reference: str | None) -> dict:
    """The person an inbox's write gives a conversation to, as assigning finds them and named as the team reads them:
    what the assistant's card says and what the write checks before it. A read makes nobody's row for «me»; nobody
    when nobody is said (to unassign it)."""
    if assignee_id is None and not reference:
        return {"id": None, "name": ""}
    person = assignee(ctx, assignee_id=assignee_id, reference=reference, unassign=False, caller=hub_user_of)
    return {"id": person.pk, "name": team_name(person)}


def _taken(row: Any, code: str) -> Conflict:
    return Conflict(str(ALREADY_ASSIGNED % {"name": team_name_at(row, "assigned_to")}), code=code)


def check_assignment(ctx: OperationContext, row: Any, target: UUID | None, *, inbox: str, only_if_unassigned: bool) -> None:
    """Refuse giving ``row`` (a conversation of the app ``inbox``, with its ``assigned_to``) to ``target``: without
    ``<inbox>.assign`` one only takes a free conversation or lets one's own go; ``only_if_unassigned`` («Assign to me»)
    never takes it from anybody. A conversation somebody else has is refused as ``<inbox>.already_assigned``."""
    current = row.assigned_to_id
    me = hub_user_of(ctx)
    mine = None if me is None else me.pk
    code = f"{inbox}.already_assigned"
    if not ctx.has(f"{inbox}.assign"):
        if current not in (None, mine):
            raise _taken(row, code)
        if target not in (None, mine):
            raise PermissionDenied(str(ONLY_YOURSELF))
    elif only_if_unassigned and current not in (None, target):
        raise _taken(row, code)


def give(ctx: OperationContext, row: Any, person: HubUser | None, *, at: dt.datetime) -> tuple[str, ...]:
    """Give ``row`` to ``person`` (``None``: to nobody), writing down who gave it (the caller's person, an API key's
    maker; nobody for the platform) and when; the fields to save. Letting it go forgets both."""
    row.assigned_to = person
    row.assigned_by = None if person is None else acting_hub_user(ctx)
    row.assigned_at = None if person is None else at
    return ("assigned_to", "assigned_by", "assigned_at")
