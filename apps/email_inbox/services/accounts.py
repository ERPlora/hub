"""Connecting, correcting and disconnecting an account, who sees it and which one the chat uses (EMAIL_INBOX-F01–F04).

Finding and trying the servers waits on other servers, so it runs before the first statement of its operation: no
transaction, lock nor place of the business's database is held while they answer (``discover`` touches no database at
all). What they answered is kept after, in the same operation. The password is sealed before anything else and is never
in an output, an event nor a log.
"""

import logging

from django.db import IntegrityError
from django.db.models import Q
from django.utils import timezone
from django.utils.translation import gettext
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload, NotFound, OperationError
from live.operations import atomic, operation
from live.outbox import record_event

from apps.email_inbox import credentials, discovery, events, mailserver, microsoft
from apps.email_inbox.mailserver import Endpoint, MailServerError, PasswordRejected, Refused, ServerNotAllowed
from apps.email_inbox.models import Account, AccountAccess
from apps.email_inbox.queries.access import NO_ACCESS, NO_ACCESS_CODE
from apps.email_inbox.queries.accounts import CONFIGURE, people_of, team, team_roles
from apps.email_inbox.schemas.accounts import (
    EmailAccountAccessIn,
    EmailAccountAccessOut,
    EmailAccountChatIn,
    EmailAccountChatOut,
    EmailAccountConnectIn,
    EmailAccountConnectOut,
    EmailAccountDiscoverIn,
    EmailAccountDiscoverOut,
    EmailAccountRefIn,
    EmailAccountRefOut,
    EmailAccountUpdateIn,
)
from base.api_keys import KeyCaller
from base.models import HubUser
from base import microsoft_return
from base.operations import is_demo_hub
from base.services.sessions import acting_hub_user

logger = logging.getLogger(__name__)

SERVER_UNREACHABLE = _("The server does not answer. Check the server and the port.")
PASSWORD_REJECTED = _("The server does not take the password: %(reason)s")
SERVER_REFUSED = _("The server refuses: %(reason)s")
MICROSOFT = _("Microsoft 365 and Outlook.com accounts cannot be connected yet.")
SIGN_IN_WITH_MICROSOFT = _("Microsoft accounts are connected and corrected by signing in with Microsoft.")
SERVER_NOT_FOUND = _("The server's settings were not found: write them by hand.")
SERVER_INCOMPLETE = _("Write the incoming and the outgoing server.")
EXISTS = _("This account is already connected.")
DEMO = _("A demo connects no email account.")
CONNECTOR_STAYS = _("Whoever connected the account always sees it.")
NOT_IN_TEAM = _("Only people of the business can see an account.")
#: What a server written by hand needs; the users default to the address.
NEEDED = ("imap_host", "imap_port", "imap_security", "smtp_host", "smtp_port", "smtp_security")
NOT_A_TOOL = "Not an assistant tool: a mailbox's password is typed in Settings, never told to the assistant."


# Trying the servers


def _microsoft_refusal() -> InvalidPayload:
    """A Microsoft account takes no password: it signs in with Microsoft, where this Hub has ERPlora's application."""
    if microsoft.configured():
        message, code = str(SIGN_IN_WITH_MICROSOFT), "email_inbox.microsoft_sign_in_needed"
    else:
        message, code = str(MICROSOFT), "email_inbox.microsoft_unsupported"
    return InvalidPayload(message, code=code, fields={"address": message})


def _refuse_microsoft(address: str, *hosts: str) -> None:
    if discovery.is_microsoft(address, *hosts):
        raise _microsoft_refusal()


def _failure(error: MailServerError) -> OperationError:
    if isinstance(error, PasswordRejected):
        return Conflict(str(PASSWORD_REJECTED) % {"reason": error.message}, code="email_inbox.password_rejected")
    if isinstance(error, Refused):
        return Conflict(str(SERVER_REFUSED) % {"reason": error.message}, code="email_inbox.server_refused")
    logger.info("email_inbox.server_unreachable reason=%s", error.message)
    return OperationError(str(SERVER_UNREACHABLE), code="email_inbox.server_unreachable", status=503)


def _not_public(error: ServerNotAllowed, incoming: Endpoint, outgoing: Endpoint) -> InvalidPayload:
    """The refusal of a host that is not a public internet address, under each server written with it."""
    sides = {"imap_host": incoming.host, "smtp_host": outgoing.host}
    fields = {field: error.message for field, host in sides.items() if host == error.host}
    return InvalidPayload(error.message, code="email_inbox.server_not_allowed", fields=fields)


def _try(incoming: Endpoint, outgoing: Endpoint, password: str) -> None:
    _refuse_microsoft("", incoming.host, outgoing.host)
    try:
        mailserver.probe(incoming, outgoing, password)
    except ServerNotAllowed as error:
        raise _not_public(error, incoming, outgoing) from None
    except MailServerError as error:
        raise _failure(error) from None


def _written(data, address: str) -> tuple[Endpoint, Endpoint]:
    return (
        Endpoint(data.imap_host, data.imap_port, data.imap_security, data.imap_username or address),
        Endpoint(data.smtp_host, data.smtp_port, data.smtp_security, data.smtp_username or address),
    )


def _looked_up(address: str) -> discovery.Lookup:
    """The servers of ``address`` found as Thunderbird finds them; Microsoft's accounts are refused as soon as their
    domain or the servers of their provider say so, before anything is tried."""
    _refuse_microsoft(address)
    lookup = discovery.discover(address)
    _refuse_microsoft(address, *lookup.hosts)
    return lookup


def _servers(data: EmailAccountConnectIn) -> tuple[Endpoint, Endpoint]:
    """The servers written by hand, all of them, or else the ones found as Thunderbird finds them."""
    if all(getattr(data, field) is None for field in (*NEEDED, "imap_username", "smtp_username")):
        found = _looked_up(data.address).found
        if found is None:
            raise InvalidPayload(str(SERVER_NOT_FOUND), code="email_inbox.server_not_found")
        return found.incoming, found.outgoing
    missing = {field: gettext("This field is required.") for field in NEEDED if getattr(data, field) is None}
    if missing:
        raise InvalidPayload(str(SERVER_INCOMPLETE), code="email_inbox.server_incomplete", fields=missing)
    return _written(data, data.address)


def _fields(incoming: Endpoint, outgoing: Endpoint) -> dict:
    return {
        "imap_host": incoming.host,
        "imap_port": incoming.port,
        "imap_security": incoming.security,
        "imap_username": incoming.username,
        "smtp_host": outgoing.host,
        "smtp_port": outgoing.port,
        "smtp_security": outgoing.security,
        "smtp_username": outgoing.username,
    }


@operation(
    "email_inbox.account.discover",
    kind="command",
    permission=CONFIGURE,
    input=EmailAccountDiscoverIn,
    output=EmailAccountDiscoverOut,
    ai={"description": NOT_A_TOOL, "risk": "high"},
    # It waits on other servers and keeps nothing.
    database=False,
)
def discover(ctx: OperationContext, data: EmailAccountDiscoverIn) -> dict:
    if not microsoft.configured():
        lookup = _looked_up(data.address)
    else:
        offered = _microsoft_of(ctx, data.address)
        if offered is None:
            lookup = discovery.discover(data.address)
            offered = _microsoft_of(ctx, data.address, *lookup.hosts)
        if offered is not None:
            return {"found": False, "is_gmail": False, "microsoft": offered}
    gmail = discovery.is_gmail(data.address, *lookup.hosts)
    if lookup.found is None:
        return {"found": False, "is_gmail": gmail}
    return {"found": True, "is_gmail": gmail, **_fields(lookup.found.incoming, lookup.found.outgoing)}


def _microsoft_of(ctx: OperationContext, address: str, *hosts: str) -> dict | None:
    """Signing in with Microsoft, for an address whose email is there; a work account's, with the page where its
    administrator approves ERPlora."""
    kind = discovery.microsoft_kind(address, *hosts)
    if kind is None:
        return None
    consent = microsoft.admin_consent_url(microsoft_return.redirect_uri(ctx.request)) if kind == microsoft.WORK else None
    return {"kind": kind, "admin_consent_url": consent}


# Connecting and correcting


def _connector(ctx: OperationContext) -> HubUser | None:
    """Who connects: the person, or the maker of the API key that does."""
    if isinstance(ctx.actor, KeyCaller):
        return HubUser.objects.filter(username=ctx.actor.owner).first() if ctx.actor.owner else None
    return acting_hub_user(ctx)


def exists() -> Conflict:
    """The refusal of an address already connected in this business."""
    return Conflict(str(EXISTS), code="email_inbox.account_exists", fields={"address": str(EXISTS)})


def keep_account(ctx: OperationContext, address: str, **fields) -> Account:
    """The account ``address`` kept with ``fields``, to read its last 30 days now; whoever connects it sees it."""
    if Account.objects.filter(address__iexact=address).exists():
        raise exists()
    connector = _connector(ctx)
    try:
        with atomic():
            account = Account.objects.create(
                address=address,
                status=Account.Status.IMPORTING,
                connected_by=connector,
                sync_due_at=timezone.now(),
                **fields,
            )
    except IntegrityError:
        raise exists() from None
    if connector is not None:
        AccountAccess.objects.create(account=account, person=connector)
    return account


@operation(
    "email_inbox.account.connect",
    kind="command",
    permission=CONFIGURE,
    input=EmailAccountConnectIn,
    output=EmailAccountConnectOut,
    ai={"description": NOT_A_TOOL, "risk": "high"},
)
def connect(ctx: OperationContext, data: EmailAccountConnectIn) -> dict:
    password = data.password.get_secret_value()
    sealed = credentials.seal(password)
    if is_demo_hub(ctx.scope):
        raise Conflict(str(DEMO), code="email_inbox.demo")
    _refuse_microsoft(data.address)
    servers = _servers(data)
    _try(*servers, password)
    account = keep_account(
        ctx, data.address, **_fields(*servers), password_token=sealed, is_gmail=discovery.is_gmail(data.address, servers[0].host)
    )
    record_event(ctx, events.ACCOUNT_CONNECTED, {"id": str(account.pk)})
    return {"id": account.pk, "address": account.address, "status": account.status}


def reopen(account: Account) -> None:
    """Save ``account`` corrected: connected again and read in the minute; one never read yet still reads its last 30
    days first."""
    account.status = Account.Status.IMPORTING if account.synced_at is None else Account.Status.CONNECTED
    account.status_message = ""
    account.unreachable_since, account.sync_due_at = None, timezone.now()
    account.save()


def _locked(account_id) -> Account:
    account = Account.objects.select_for_update().filter(pk=account_id).first()
    if account is None:
        raise NotFound(str(NO_ACCESS), code=NO_ACCESS_CODE)
    return account


@operation(
    "email_inbox.account.update",
    kind="command",
    permission=CONFIGURE,
    input=EmailAccountUpdateIn,
    output=EmailAccountConnectOut,
    ai={"description": NOT_A_TOOL, "risk": "high"},
)
def update(ctx: OperationContext, data: EmailAccountUpdateIn) -> dict:
    password = data.password.get_secret_value()
    sealed = credentials.seal(password)
    servers = (
        Endpoint(data.imap_host, data.imap_port, data.imap_security, data.imap_username),
        Endpoint(data.smtp_host, data.smtp_port, data.smtp_security, data.smtp_username),
    )
    _try(*servers, password)
    account = _locked(data.account_id)
    if account.transport == Account.Transport.GRAPH:
        raise _microsoft_refusal()
    for field, value in _fields(*servers).items():
        setattr(account, field, value)
    account.password_token = sealed
    account.is_gmail = discovery.is_gmail(account.address, servers[0].host)
    reopen(account)
    record_event(ctx, events.ACCOUNT_UPDATED, {"id": str(account.pk)})
    return {"id": account.pk, "address": account.address, "status": account.status}


# Who sees it


def _access_out(account: Account) -> dict:
    return {"id": account.pk, "people": people_of([account]).get(account.pk, [])}


def _checked_people(ctx: OperationContext, account: Account, wanted: set) -> None:
    in_team = set(team(team_roles(ctx)).values_list("pk", flat=True))
    if wanted - in_team:
        message = str(NOT_IN_TEAM)
        raise InvalidPayload(message, code="email_inbox.not_in_team", fields={"people": message})
    if account.connected_by_id in in_team and account.connected_by_id not in wanted:
        raise Conflict(str(CONNECTOR_STAYS), code="email_inbox.connector_stays")


@operation(
    "email_inbox.account.set_access",
    kind="command",
    permission=CONFIGURE,
    input=EmailAccountAccessIn,
    output=EmailAccountAccessOut,
    repeatable=True,
    ai={
        "description": "Choose who of the team sees an email account: everyone listed sees it and its conversations, "
        "whoever is left out stops seeing it at once. Whoever connected it always sees it.",
        "risk": "normal",
        "does": ("remove",),
        "asks": {
            "en": (
                "let Luis see the bookings@ email account",
                "only Marta and Ana should see info@",
                "take Jorge off the orders@ email account",
            ),
            "es": (
                "deja que Luis vea la cuenta de correo de reservas",
                "que solo Marta y Ana vean info@",
                "quita a Jorge de la cuenta de correo de pedidos",
            ),
        },
    },
)
def set_access(ctx: OperationContext, data: EmailAccountAccessIn) -> dict:
    account = _locked(data.account_id)
    wanted = set(data.people)
    _checked_people(ctx, account, wanted)
    current = set(AccountAccess.objects.filter(account=account).values_list("person_id", flat=True))
    if wanted != current:
        AccountAccess.objects.filter(account=account, person_id__in=current - wanted).delete()
        AccountAccess.objects.bulk_create(
            [AccountAccess(account=account, person_id=person) for person in sorted(wanted - current)]
        )
        record_event(ctx, events.ACCOUNT_ACCESS_CHANGED, {"id": str(account.pk)})
    return _access_out(account)


# Disconnecting, and the chat's


@operation(
    "email_inbox.account.disconnect",
    kind="command",
    permission=CONFIGURE,
    input=EmailAccountRefIn,
    output=EmailAccountRefOut,
    repeatable=True,
    ai={
        "description": "Disconnect an email account: its conversations, notes and pending emails are deleted from the "
        "Hub (irreversible); its mail stays in its mailbox, untouched.",
        "risk": "high",
        "asks": {
            "en": (
                "disconnect the bookings@ email account",
                "remove info@ from the email inbox",
                "stop reading the orders@ mailbox in the Hub",
            ),
            "es": (
                "desconecta la cuenta de correo de reservas",
                "quita info@ de la bandeja de correo",
                "deja de leer el buzón de pedidos en el Hub",
            ),
        },
    },
)
def disconnect(ctx: OperationContext, data: EmailAccountRefIn) -> dict:
    account = _locked(data.account_id)
    account_id = account.pk
    record_event(ctx, events.ACCOUNT_DISCONNECTED, {"id": str(account_id)})
    account.delete()
    return {"id": account_id}


@operation(
    "email_inbox.account.set_chat",
    kind="command",
    permission=CONFIGURE,
    input=EmailAccountChatIn,
    output=EmailAccountChatOut,
    ai={
        "description": "Not an assistant tool: the business's chat marks its account from its own settings.",
        "risk": "high",
    },
)
def set_chat(ctx: OperationContext, data: EmailAccountChatIn) -> dict:
    rows = list(Account.objects.select_for_update().filter(Q(is_chat=True) | Q(pk=data.account_id)).order_by("pk"))
    if data.account_id is not None and data.account_id not in {row.pk for row in rows}:
        raise NotFound(str(NO_ACCESS), code=NO_ACCESS_CODE)
    # The one marked before is unmarked first: one chat's account at a time is a constraint of the database.
    for account in sorted(rows, key=lambda row: row.pk == data.account_id):
        marked = account.pk == data.account_id
        if account.is_chat != marked:
            account.is_chat = marked
            account.save(update_fields=["is_chat", "updated_at"])
            record_event(ctx, events.ACCOUNT_UPDATED, {"id": str(account.pk)})
    return {"account_id": data.account_id}
