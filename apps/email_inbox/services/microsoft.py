"""Connecting a Microsoft mailbox by signing in with Microsoft, and signing in again to one whose permission stopped
working. The attempt (msal's flow with its PKCE code verifier) is kept in the session of the browser that started it,
as msal's web apps keep it, so only that browser, in this business, can redeem Microsoft's code."""

import logging
import time
from dataclasses import replace

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, NotFound, OperationError, PermissionDenied
from live.operations import operation
from live.outbox import record_event

from apps.email_inbox import credentials, discovery, events, graph, mailserver, microsoft
from apps.email_inbox.models import Account
from apps.email_inbox.queries.access import NO_ACCESS, NO_ACCESS_CODE
from apps.email_inbox.queries.accounts import CONFIGURE
from apps.email_inbox.schemas.microsoft import (
    MicrosoftConnectIn,
    MicrosoftConnectOut,
    MicrosoftSignInIn,
    MicrosoftSignInOut,
)
from apps.email_inbox.services.accounts import DEMO, MICROSOFT, exists, keep_account, reopen
from base import microsoft_return, outbound
from base.api_keys import KeyCaller
from base.operations import is_demo_hub

logger = logging.getLogger(__name__)

#: Where a browser's session keeps its attempts: ``{reference: {flow, address, account_id, at}}``.
ATTEMPTS = "email_inbox.microsoft_sign_in"
NOT_A_TOOL = "Not an assistant tool: signing in with Microsoft happens on Microsoft's page, in a browser."
BROWSER_ONLY = _("Sign in with Microsoft from the Hub, in a browser.")
EXPIRED = _("The sign-in expired. Try again.")
DENIED = _("Permission was not given to ERPlora at Microsoft.")
ADMIN_APPROVAL = _(
    "Your organization asks an administrator of its Microsoft 365 to approve ERPlora. Send them the approval link "
    "and, once they approve it, sign in with Microsoft again."
)
OTHER_ACCOUNT = _("You signed in with another Microsoft account. Sign in with %(address)s on Microsoft's page.")
NO_MAILBOX_ACCESS = _(
    "You signed in to Microsoft as %(signed_in)s, which cannot open %(address)s. Sign in with that mailbox's account, "
    "or with one that has full access to it and permission to send as it."
)
REFUSED = _("Microsoft refuses: %(reason)s")
UNREACHABLE = _("Microsoft does not answer. Try again in a few minutes.")
#: What Microsoft's page refusing says, by why it refused.
REFUSALS = {
    microsoft.DENIED: (DENIED, "email_inbox.microsoft_denied"),
    microsoft.ADMIN_APPROVAL: (ADMIN_APPROVAL, "email_inbox.microsoft_admin_approval"),
    microsoft.EXPIRED: (EXPIRED, "email_inbox.microsoft_expired"),
}


def _session(ctx: OperationContext):
    """The session of the browser that asks: a sign-in is kept there, so an API key or a call without one has none."""
    session = getattr(ctx.request, "session", None)
    if session is None or isinstance(ctx.actor, KeyCaller):
        raise PermissionDenied(str(BROWSER_ONLY), code="email_inbox.microsoft_browser_only")
    return session


def _failure(error: mailserver.MailServerError) -> OperationError:
    if isinstance(error, microsoft.SignInRefused):
        message, code = REFUSALS[error.reason]
        return Conflict(str(message), code=code)
    if isinstance(error, microsoft.ApplicationRefused):
        return OperationError(error.message, code="email_inbox.microsoft_unavailable", status=503)
    if isinstance(error, mailserver.Unreachable):
        logger.info("email_inbox.microsoft_unreachable reason=%s", error.message)
        return OperationError(str(UNREACHABLE), code="email_inbox.microsoft_unreachable", status=503)
    return Conflict(str(REFUSED) % {"reason": error.message}, code="email_inbox.microsoft_refused")


# Starting the sign-in


def _target(ctx: OperationContext, data: MicrosoftSignInIn) -> tuple[str, str | None, str]:
    """The address to connect, the account to sign in again (if any) and who is expected to sign in."""
    if is_demo_hub(ctx.scope):
        raise Conflict(str(DEMO), code="email_inbox.demo")
    if data.account_id is None:
        if Account.objects.filter(address__iexact=data.address).exists():
            raise exists()
        return data.address, None, data.address
    account = Account.objects.filter(pk=data.account_id, transport=Account.Transport.GRAPH).first()
    if account is None:
        raise NotFound(str(NO_ACCESS), code=NO_ACCESS_CODE)
    return account.address, str(account.pk), account.signed_in_as


def _keep(session, reference: str, attempt: dict) -> None:
    """Keep ``attempt`` in ``session`` under ``reference``, and let go of the ones past their ten minutes."""
    now = time.time()
    attempts = session.get(ATTEMPTS) or {}
    live = {key: started for key, started in attempts.items() if now - started["at"] < microsoft_return.STATE_MAX_AGE}
    session[ATTEMPTS] = {**live, reference: {**attempt, "at": now}}


@operation(
    "email_inbox.account.microsoft_sign_in",
    kind="command",
    permission=CONFIGURE,
    input=MicrosoftSignInIn,
    output=MicrosoftSignInOut,
    ai={"description": NOT_A_TOOL, "risk": "high"},
    # It waits on Microsoft's sign-in addresses: no transaction holds the business's database meanwhile.
    database=False,
)
def microsoft_sign_in(ctx: OperationContext, data: MicrosoftSignInIn) -> dict:
    """Starts signing in with Microsoft to connect a Microsoft mailbox, or to sign in again to one already connected.

    It answers Microsoft's page, where the mailbox's owner signs in and gives permission, and the page where an
    administrator approves ERPlora for their organization. email_inbox.account.microsoft_connect finishes it, within ten
    minutes and from the same session.
    """
    session = _session(ctx)
    if not microsoft.configured():
        raise Conflict(str(MICROSOFT), code="email_inbox.microsoft_unsupported")
    address, account_id, expected = outbound.apart(_target, ctx, data)
    # A personal account has no shared mailboxes: asked for them, Microsoft refuses its sign-in.
    kind = microsoft.PERSONAL if discovery.is_personal_microsoft(address) else microsoft.WORK
    state, reference = microsoft_return.sign_state(ctx.scope.key)
    redirect_uri = microsoft_return.redirect_uri(ctx.request)
    try:
        flow = microsoft.begin(redirect_uri, state, kind, expected)
    except mailserver.MailServerError as error:
        raise _failure(error) from None
    _keep(session, reference, {"flow": flow, "address": address, "account_id": account_id})
    return {"url": flow["auth_uri"], "admin_consent_url": microsoft.admin_consent_url(redirect_uri)}


# Coming back from Microsoft


def _taken(ctx: OperationContext, session, state: str) -> dict:
    """The attempt of this session that ``state`` names, once and only if it was signed for this business."""
    signed = microsoft_return.read_state(state)
    attempts = dict(session.get(ATTEMPTS) or {})
    attempt = attempts.pop(signed["nonce"], None) if signed and signed["hub"] == ctx.scope.key else None
    if attempt is None:
        raise Conflict(str(EXPIRED), code="email_inbox.microsoft_expired")
    session[ATTEMPTS] = attempts
    return attempt


def _signed_in(attempt: dict, data: MicrosoftConnectIn) -> microsoft.Grant:
    """The grant Microsoft gave for ``attempt``, once Graph lets it into the mailbox."""
    address = attempt["address"]
    returned = {"state": data.state, "code": data.code, "error": data.error, "error_description": data.error_description}
    try:
        grant = microsoft.redeem(attempt["flow"], {key: value for key, value in returned.items() if value})
    except mailserver.MailServerError as error:
        raise _failure(error) from None
    if grant.personal and grant.signed_in_as.casefold() != address.casefold():
        raise Conflict(str(OTHER_ACCOUNT) % {"address": address}, code="email_inbox.microsoft_other_account")
    return _opened(address, grant)


def _opened(address: str, grant: microsoft.Grant) -> microsoft.Grant:
    """``grant`` once Graph lets it into the mailbox ``address``, with the renewal Microsoft gave meanwhile, if any."""
    renewed: list[str] = []
    try:
        with graph.Mailbox(address, grant.signed_in_as, grant.cache, renewed.append) as mailbox:
            mailbox.probe()
    # Graph refuses the mailbox to whoever cannot open it with a 403 or a 404, and one of another organization with a
    # 401 that a grant just given still gets once renewed.
    except (graph.NoAccess, mailserver.PasswordRejected):
        refused = str(NO_MAILBOX_ACCESS) % {"signed_in": grant.signed_in_as, "address": address}
        raise Conflict(refused, code="email_inbox.microsoft_no_access") from None
    except mailserver.MailServerError as error:
        raise _failure(error) from None
    return replace(grant, cache=renewed[-1]) if renewed else grant


def _signed_in_again(account_id: str, grant: microsoft.Grant, sealed: str) -> Account:
    account = Account.objects.select_for_update().filter(pk=account_id, transport=Account.Transport.GRAPH).first()
    if account is None:
        raise NotFound(str(NO_ACCESS), code=NO_ACCESS_CODE)
    account.grant_token, account.signed_in_as = sealed, grant.signed_in_as
    reopen(account)
    return account


@operation(
    "email_inbox.account.microsoft_connect",
    kind="command",
    permission=CONFIGURE,
    input=MicrosoftConnectIn,
    output=MicrosoftConnectOut,
    ai={"description": NOT_A_TOOL, "risk": "high"},
)
def microsoft_connect(ctx: OperationContext, data: MicrosoftConnectIn) -> dict:
    """Finishes signing in with Microsoft with what Microsoft's page gave back: the mailbox is connected or signed in
    to again.

    The mailbox is opened first: a sign-in whose account cannot open it, one older than ten minutes or one started in
    another session is refused. A new mailbox has its last 30 days read first.
    """
    session = _session(ctx)
    if is_demo_hub(ctx.scope):
        raise Conflict(str(DEMO), code="email_inbox.demo")
    attempt = _taken(ctx, session, data.state)
    grant = _signed_in(attempt, data)
    sealed = credentials.seal(grant.cache)
    again = attempt["account_id"] is not None
    if again:
        account = _signed_in_again(attempt["account_id"], grant, sealed)
        record_event(ctx, events.ACCOUNT_UPDATED, {"id": str(account.pk)})
    else:
        fields = {"transport": Account.Transport.GRAPH, "grant_token": sealed, "signed_in_as": grant.signed_in_as}
        account = keep_account(ctx, attempt["address"], password_token="", **fields)
        record_event(ctx, events.ACCOUNT_CONNECTED, {"id": str(account.pk)})
    return {"id": account.pk, "address": account.address, "status": account.status, "reconnected": again}
