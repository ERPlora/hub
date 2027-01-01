"""The user accounts a staff record can hang from (STAFF-F03)."""

from uuid import UUID

from django.db.models import QuerySet
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import InvalidPayload
from live.operations import INTERNAL, operation

from apps.staff.schemas.accounts import AccountCheckIn, AccountCheckOut, AccountListIn, AccountPage
from base.models import HubUser
from base.permissions import require_any
from base.queries.people import SHOWN_NAMES, by_shown_name, team_name
from base.queries.seats import members_of
from base.text_search import contains_text

from .reads import _page

#: Who may read the accounts: whoever adds or edits a record (the «Hub user» selector of the form). The list asks for
#: the team's view to reach it, since an operation names one permission and an assistant tool needs one.
ACCOUNT_PERMISSIONS = ("staff.add_member", "staff.change_member")

USER_NOT_IN_BUSINESS = _("That Hub user has no access to this business.")


def accounts(ctx: OperationContext) -> QuerySet[HubUser]:
    """The people of the business's database (``base.HubUser``) who are still in it and have access to it: the ones
    Employees lists, whoever has not entered yet included, since their record is made ready before their first day.
    Who they are is control's, read first: a query never joins two databases."""
    return HubUser.objects.filter(username__in=list(members_of(ctx.scope.key)), is_active=True)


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
    """Lists the user accounts with access to this business that a staff record can be linked to, each by the name
    the rest of the Hub shows for that person.

    Accounts that have not signed in to the business yet are listed too. The user_id of each is what
    staff.member.create and staff.member.update take; the search looks into the name and the email."""
    require_any(ctx, ACCOUNT_PERMISSIONS)
    people = by_shown_name(accounts(ctx))
    if params.user_id:
        people = people.filter(pk=params.user_id)
    if params.search:
        people = people.filter(contains_text(params.search, *SHOWN_NAMES, "name", "email"))
    page = _page(people, params)
    page["rows"] = [
        {"user_id": person.pk, "name": team_name(person)} for person in page["rows"]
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
    return {"id": person.pk, "name": team_name(person)}
