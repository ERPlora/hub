"""What is read of the connected accounts: each person's in the inbox with their unread conversations, every account in
Settings with who sees it and its servers, the accounts a person may send from, the people who see an account (or the
whole team, to choose them) and the bell's count of accounts whose password was refused. Never a password."""

from collections import defaultdict
from uuid import UUID

from django.db.models import Count, QuerySet
from live.context import OperationContext
from live.operations import INTERNAL, operation
from live.permissions import refusal

from apps.email_inbox.models import Account, AccountAccess, Conversation, View
from apps.email_inbox.queries import access
from apps.email_inbox.schemas.accounts import (
    SERVER_FIELDS,
    EmailAccountCountIn,
    EmailAccountCountOut,
    EmailAccountGetIn,
    EmailAccountListIn,
    EmailAccountOut,
    EmailAccountListOut,
    EmailAccountSendersIn,
    EmailAccountSendersOut,
    EmailAgentListIn,
    EmailAgentPage,
)
from base.models import HubUser, Membership
from base.queries.people import SHOWN_NAMES, by_shown_name, team_name, team_name_at, with_shown_names
from base.text_search import contains_text

VIEW = "email_inbox.view"
REPLY = "email_inbox.reply"
CONFIGURE = "email_inbox.configure"


def require(ctx: OperationContext, permission: str) -> None:
    """Refuse ``ctx`` what needs ``permission`` beyond the operation's own, as the operation would."""
    if not ctx.has(permission):
        raise refusal(permission)


def team_roles(ctx: OperationContext) -> dict[str, str]:
    """``{username: role}`` of the people of this business, read from control first (a query never joins two
    databases)."""
    return dict(Membership.objects.team(ctx.scope.key).values_list("user__username", "role"))


def team(roles: dict[str, str]) -> QuerySet[HubUser]:
    """The people of the business in its own database who are still in it."""
    return HubUser.objects.filter(username__in=list(roles), is_active=True)


def _unread(accounts: list[Account]) -> dict[UUID, int]:
    rows = Conversation.objects.filter(account__in=accounts, view=View.IMPORTANT, unread_count__gt=0)
    return dict(rows.values("account").annotate(count=Count("id")).values_list("account", "count"))


def people_of(accounts: list[Account]) -> dict[UUID, list[dict]]:
    """``{account id: [{id, name}]}``: who sees each of ``accounts``, by the name the team sees, in that order."""
    pairs = list(AccountAccess.objects.filter(account__in=accounts).values_list("account_id", "person_id"))
    people = by_shown_name(HubUser.objects.filter(pk__in={person for _account, person in pairs}))
    named = {person.pk: {"id": person.pk, "name": team_name(person)} for person in people}
    order = {person: index for index, person in enumerate(named)}
    seen: dict[UUID, list[dict]] = defaultdict(list)
    for account, person in sorted(pairs, key=lambda pair: order[pair[1]]):
        seen[account].append(named[person])
    return seen


def _settings(account: Account, people: dict[UUID, list[dict]]) -> dict:
    connector = account.connected_by_id
    return {
        "people": people.get(account.pk, []),
        "connected_by": {"id": connector, "name": team_name_at(account, "connected_by")} if connector else None,
        "signed_in_as": account.signed_in_as or None,
        # A Microsoft account has no servers: its fields are empty.
        **{field: getattr(account, field) or None for field in SERVER_FIELDS},
    }


def _row(account: Account, unread: int) -> dict:
    return {
        "id": account.pk,
        "address": account.address,
        "status": account.status,
        "status_message": account.status_message,
        "transport": account.transport,
        "unread": unread,
        "connected_at": account.connected_at,
        "synced_at": account.synced_at,
        "unreachable_since": account.unreachable_since,
    }


@operation(
    "email_inbox.account.list",
    kind="query",
    permission=VIEW,
    input=EmailAccountListIn,
    output=EmailAccountListOut,
    ai={
        "description": "The business's email accounts the person has access to, with how many conversations each "
        "has unread and its state (connected, reading its last 30 days, its password refused by its server, or its "
        "server not answering). With settings, every account with who sees it (only for who configures).",
        "asks": {
            "en": (
                "which email accounts do we have connected?",
                "does any email account need its password corrected?",
                "who can see the bookings@ email account?",
            ),
            "es": (
                "¿qué cuentas de correo tenemos en la bandeja?",
                "¿alguna cuenta de correo pide revisar la contraseña?",
                "¿quién ve la cuenta de correo de reservas?",
            ),
        },
    },
)
def list_accounts(ctx: OperationContext, data: EmailAccountListIn) -> dict:
    """Lists the business's email accounts the caller has access to, each with its unread conversations and its state.

    The state says whether it is connected, reading its last 30 days, has its password refused by its server or gets
    no answer from it. With settings, every account of the business, with who sees it and its servers (only for who configures
    the inbox).
    """
    if data.settings:
        require(ctx, CONFIGURE)
        accounts = list(with_shown_names(Account.objects.select_related("connected_by"), "connected_by"))
    else:
        accounts = list(access.accounts_of(ctx))
    unread = _unread(accounts)
    people = people_of(accounts) if data.settings else {}
    rows = []
    for account in accounts:
        row = _row(account, unread.get(account.pk, 0))
        if data.settings:
            row |= _settings(account, people)
        rows.append(row)
    return {"rows": rows, "any_connected": bool(accounts) or Account.objects.exists()}


# Not an assistant tool: what names an account on the cards of the writes that take it, by its address; the model finds
# the accounts in their list. Settings reaches every account.
@operation(
    "email_inbox.account.get",
    kind="query",
    permission=VIEW,
    input=EmailAccountGetIn,
    output=EmailAccountOut,
    ai=INTERNAL,
)
def get_account(ctx: OperationContext, data: EmailAccountGetIn) -> dict:
    found = Account.objects.filter(pk=data.id).first() if ctx.has(CONFIGURE) else None
    account = found or access.account(ctx, data.id)
    return _row(account, _unread([account]).get(account.pk, 0))


# The business's mail (base/business_mail.py) reads it; neither the assistant nor an automation offers it.
@operation(
    "email_inbox.account.senders",
    kind="query",
    permission=VIEW,
    input=EmailAccountSendersIn,
    output=EmailAccountSendersOut,
    ai={"description": "Not an assistant tool: what the business's mail reads to offer «Send from».", "risk": "high"},
)
def senders(ctx: OperationContext, data: EmailAccountSendersIn) -> dict:
    if not ctx.has(REPLY):
        return {"rows": []}
    return {"rows": list(access.accounts_of(ctx).values("id", "address", "status", "transport"))}


@operation(
    "email_inbox.agent.list",
    kind="query",
    permission=VIEW,
    input=EmailAgentListIn,
    output=EmailAgentPage,
    ai={
        "description": "Who of the team has access to an email account, those a conversation of it can be assigned "
        "to; without an account, the whole team, to choose who has access to one (only for who configures). Search by "
        "name.",
        "asks": {
            "en": (
                "who can I assign the bookings@ emails to?",
                "which of our people see the info@ email account?",
                "find Jorge among the people of the email inbox",
            ),
            "es": (
                "¿a quién puedo asignar los correos de reservas?",
                "¿qué personas ven la cuenta de correo info@?",
                "busca a Jorge entre la gente de la bandeja de correo",
            ),
        },
    },
)
def list_agents(ctx: OperationContext, data: EmailAgentListIn) -> dict:
    """Lists who of the team has access to an email account: the people a conversation of it can be assigned to.

    Without an account, the whole team, to choose who sees one (only for who configures the inbox). Searchable by name.
    """
    roles = team_roles(ctx)
    people = team(roles)
    if data.account_id is None:
        require(ctx, CONFIGURE)
    else:
        people = people.filter(email_accounts__account=access.account(ctx, data.account_id))
    rows = by_shown_name(people)
    if data.search:
        rows = rows.filter(contains_text(data.search, *SHOWN_NAMES, "name"))
    found = rows[data.offset : data.offset + data.limit]
    return {
        "rows": [
            {"id": person.pk, "name": team_name(person), "role": roles[person.username]}
            for person in found
        ],
        "total": rows.count(),
        "limit": data.limit,
        "offset": data.offset,
    }


# The bell's counter (apps.py); neither the assistant nor an automation offers it.
@operation(
    "email_inbox.account.count_rejected",
    kind="query",
    permission=CONFIGURE,
    input=EmailAccountCountIn,
    output=EmailAccountCountOut,
    ai={"description": "Not an assistant tool: the bell's count, which leads to Settings.", "risk": "high"},
)
def count_rejected(ctx: OperationContext, data: EmailAccountCountIn) -> dict:
    rejected = Account.objects.filter(status=Account.Status.PASSWORD_REJECTED, transport=Account.Transport.IMAP)
    return {"count": rejected.count()}


@operation(
    "email_inbox.account.count_signed_out",
    kind="query",
    permission=CONFIGURE,
    input=EmailAccountCountIn,
    output=EmailAccountCountOut,
    ai={"description": "Not an assistant tool: the bell's count, which leads to Settings.", "risk": "high"},
)
def count_signed_out(ctx: OperationContext, data: EmailAccountCountIn) -> dict:
    """The Microsoft accounts whose permission stopped working: they wait to be signed in with Microsoft again."""
    signed_out = Account.objects.filter(status=Account.Status.PASSWORD_REJECTED, transport=Account.Transport.GRAPH)
    return {"count": signed_out.count()}
