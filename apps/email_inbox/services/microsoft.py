"""Connecting a Microsoft mailbox by signing in with Microsoft (EMAIL_INBOX-F23), and signing in again to an account
whose permission stopped working (EMAIL_INBOX-F03).

It starts in the browser of whoever configures: ``microsoft_sign_in`` signs a state for this business
(``base.microsoft_return``) and keeps the attempt (msal's flow with its PKCE code verifier, the address, and the account
to sign in again) in that browser's session under the state's reference, as msal's web apps keep it: ten minutes, one
use. Microsoft's page comes back through the platform's return to this business's Settings, which hands what it
answered to ``microsoft_connect``: the state has to be signed for this business and name an attempt of this session.
Microsoft is asked (the code redeemed, the mailbox tried through Graph) before the first statement of the operation; the
grant is sealed as the passwords are, and no output, event nor log carries it.
"""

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
    "Your Microsoft account has no access to %(address)s. Ask whoever manages your Microsoft 365 for full access to "
    "that mailbox and permission to send as it."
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
        personal = discovery.microsoft_kind(data.address) == microsoft.PERSONAL
        return data.address, None, data.address if personal else ""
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
    session = _session(ctx)
    if not microsoft.configured():
        raise Conflict(str(MICROSOFT), code="email_inbox.microsoft_unsupported")
    address, account_id, expected = outbound.apart(_target, ctx, data)
    kind = discovery.microsoft_kind(address) or microsoft.WORK
    state, reference = microsoft_return.sign_state(ctx.scope.key)
    try:
        flow = microsoft.begin(microsoft_return.redirect_uri(ctx.request), state, kind, expected)
    except mailserver.MailServerError as error:
        raise _failure(error) from None
    _keep(session, reference, {"flow": flow, "address": address, "account_id": account_id})
    return {"url": flow["auth_uri"]}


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
    renewed: list[str] = []
    try:
        grant = microsoft.redeem(attempt["flow"], {key: value for key, value in returned.items() if value})
        if grant.personal and grant.signed_in_as.casefold() != address.casefold():
            raise Conflict(str(OTHER_ACCOUNT) % {"address": address}, code="email_inbox.microsoft_other_account")
        with graph.Mailbox(address, grant.signed_in_as, grant.cache, renewed.append) as mailbox:
            mailbox.probe()
    except graph.NoAccess:
        raise Conflict(str(NO_MAILBOX_ACCESS) % {"address": address}, code="email_inbox.microsoft_no_access") from None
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
