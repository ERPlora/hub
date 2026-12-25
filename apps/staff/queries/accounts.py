"""The user accounts a staff record can hang from (STAFF-F03)."""

from uuid import UUID

from django.db.models import CharField, OuterRef, QuerySet, Subquery, Value
from django.db.models.functions import Coalesce, Concat, Trim
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import InvalidPayload
from live.operations import INTERNAL, operation

from apps.staff.schemas.accounts import AccountCheckIn, AccountCheckOut, AccountListIn, AccountPage
from base.models import HubUser
from base.permissions import require_any
from base.queries.people import by_shown_name, team_name
from base.queries.seats import members_of
from base.text_search import contains_text

from .reads import _page, live_members

#: Who may read the accounts: whoever adds or edits a record (the «Hub user» selector of the form). The list asks for
#: the team's view to reach it, since an operation names one permission and an assistant tool needs one.
ACCOUNT_PERMISSIONS = ("staff.add_member", "staff.change_member")

USER_NOT_IN_BUSINESS = _("That Hub user has no access to this business.")


def accounts(ctx: OperationContext) -> QuerySet[HubUser]:
    """The people of the business's database (``base.HubUser``) who are still in it and have access to it: the ones
    Employees lists, whoever has not entered yet included, since their record is made ready before their first day.
    Who they are is control's, read first: a query never joins two databases. Each with the name of the live record
    hung from it (``record_name``), the name the business knows that person by."""
    people = HubUser.objects.filter(username__in=list(members_of(ctx.scope.key)), is_active=True)
    return people.annotate(record_name=_record_name())


def _record_name() -> Coalesce:
    record = live_members().filter(user=OuterRef("pk"))
    full = record.annotate(full=Trim(Concat("first_name", Value(" "), "last_name"))).values("full")[:1]
    return Coalesce(Subquery(full, output_field=CharField()), Value(""))


def account(ctx: OperationContext, user_id: UUID) -> HubUser:
    """The account ``user_id`` of ``accounts``; one that is not refuses the datum, as a record's write refuses it."""
    person = accounts(ctx).filter(pk=user_id).first()
    if person is None:
        raise InvalidPayload(str(USER_NOT_IN_BUSINESS), fields={"user_id": str(USER_NOT_IN_BUSINESS)})
    return person


@operation(
    "staff.account.list",
    kind="query",
    permission="staff.view",  # and either of ACCOUNT_PERMISSIONS, checked below
    input=AccountListIn,
    output=AccountPage,
    ai={
        "asks": {
            "en": (
                "which accounts can I link to a staff record?",
                "who has a user I can attach to the team list?",
                "find Marta's account to hang her record from it",
            ),
            "es": (
                "¿qué cuentas puedo vincular a una ficha del personal?",
                "¿quién tiene usuario para engancharlo a su ficha?",
                "dame el usuario de Marta para vincular su ficha",
            ),
        },
        "description": "Lists the user accounts with access to this business that a staff record can be linked to, also "
        "those of people who have not signed in to it yet: "
        "each one's user_id, the id staff.member.create and staff.member.update take, and its name.",
    },
)
def list_accounts(ctx: OperationContext, params: AccountListIn) -> dict:
    """STAFF-F03: the accounts a record can hang from, by the name the rest of the Hub calls each person."""
    require_any(ctx, ACCOUNT_PERMISSIONS)
    people = by_shown_name(accounts(ctx), staff_name="record_name")
    if params.user_id:
        people = people.filter(pk=params.user_id)
    if params.search:
        people = people.filter(contains_text(params.search, "own_name", "record_name", "name", "email"))
    page = _page(people, params)
    page["rows"] = [
        {"user_id": person.pk, "name": team_name(person, person.own_name, person.record_name)} for person in page["rows"]
    ]
    return page


# Not an assistant tool: what the assistant reads to check the account of a record before its card (``check``).
@operation(
    "staff.account.check",
    kind="query",
    permission=None,  # either of ACCOUNT_PERMISSIONS, checked below: no more than the writes it checks ask for
    input=AccountCheckIn,
    output=AccountCheckOut,
    ai=INTERNAL,
)
def check_account(ctx: OperationContext, params: AccountCheckIn) -> dict:
    """STAFF-F03: the account a record would hang from, refused as the record's write refuses it."""
    require_any(ctx, ACCOUNT_PERMISSIONS)
    if params.user_id is None:
        return {"id": None, "name": ""}
    person = account(ctx, params.user_id)
    return {"id": person.pk, "name": team_name(person, staff_name=person.record_name)}
