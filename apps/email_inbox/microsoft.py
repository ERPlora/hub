"""ERPlora's application at Microsoft: the sign-in that connects a Microsoft mailbox, the access tokens with which it is
read and sent from through Graph (``graph``), and what Microsoft's refusals mean for its account.

The sign-in is OAuth's authorization code with PKCE, as msal runs it for a web app: ``begin`` gives the flow (the
address of Microsoft's page, and the code verifier the business keeps for the attempt), and ``redeem`` takes Microsoft's
answer, with that flow, to the grant and who signed in. A work account is asked for its shared mailboxes too; a
personal one has none to give. A refusal on Microsoft's page says why (``SignInRefused``): permission not given, an
administrator's approval needed (``admin_consent_url`` is the address to send that administrator), or the sign-in
expired.

The grant a sign-in leaves is msal's token cache, serialized: its refresh token and the access token it last gave.
``token`` gives the access token while it lasts and renews it with the refresh token when it runs out (or when Graph
no longer takes it), and Microsoft gives a new refresh token each time: the grant comes back renewed, for its account
to keep. Microsoft's refusals, as ``mailserver``'s errors, so every reading, delivery and attachment treats them as it
treats a mail server's:

- the grant no longer valid (withdrawn, the password changed, a consent or a second step to give): ``PasswordRejected``,
  and the account waits to be signed in again;
- ERPlora's own application refused (its secret wrong or expired), or not set up on this Hub: ``ApplicationRefused``,
  said with the Hub's own words and logged as an error with Microsoft's; never a state of the account, which did nothing
  wrong;
- Microsoft silent or busy: ``Unreachable``, tried again at the next reading.
"""

import logging
import re
from dataclasses import dataclass, field
from urllib.parse import urlencode

import httpx
import msal
from django.conf import settings
from django.utils.translation import gettext_lazy as _

from apps.email_inbox import mailserver

logger = logging.getLogger(__name__)

#: What a renewed access token asks for. It carries every permission the account's grant has, the shared mailboxes'
#: included: these two are the ones every grant has.
SCOPES = ("https://graph.microsoft.com/Mail.ReadWrite", "https://graph.microsoft.com/Mail.Send")
#: What a work account's sign-in asks for besides: the shared mailboxes its person may open. msal adds ``openid``,
#: ``profile`` and ``offline_access`` to every sign-in.
SHARED_SCOPES = ("https://graph.microsoft.com/Mail.ReadWrite.Shared", "https://graph.microsoft.com/Mail.Send.Shared")
#: The tenant of every personal account of Microsoft (Outlook.com, Hotmail, Live).
PERSONAL_TENANT = "9188040d-6c67-4c5b-b112-36a304b66dad"
WORK, PERSONAL = "work", "personal"
#: Why Microsoft gave no grant: permission not given, an administrator's approval needed, the sign-in expired.
DENIED, ADMIN_APPROVAL, EXPIRED = "denied", "admin_approval", "expired"
_ADMIN_APPROVAL = re.compile(r"\bAADSTS(65001|90094|90099|650056)\b")
_MICROSOFT_BUSY = frozenset({"temporarily_unavailable", "server_error"})
#: Seconds Microsoft has to answer, as the mail servers have.
TIMEOUT = 30
#: msal's cache of Microsoft's answers that do not change: its sign-in addresses are read once per process.
HTTP_CACHE: dict = {}
NOT_SET_UP = _("This Hub cannot reach Microsoft mailboxes right now.")
_GRANT_REFUSED = frozenset({"invalid_grant", "interaction_required"})
_APPLICATION_REFUSED = frozenset({"invalid_client", "unauthorized_client"})


class ApplicationRefused(mailserver.MailServerError):
    """ERPlora's own application at Microsoft was refused, or this Hub does not have it: the platform's fault, which
    leaves the account as it was."""

    def __init__(self) -> None:
        super().__init__(str(NOT_SET_UP))


class SignInRefused(mailserver.MailServerError):
    """Microsoft gave no grant: ``reason`` is ``DENIED``, ``ADMIN_APPROVAL`` or ``EXPIRED``; the message, its words."""

    def __init__(self, reason: str, said: str = "") -> None:
        super().__init__(said)
        self.reason = reason


@dataclass(frozen=True)
class Grant:
    """What a sign-in left: the grant (msal's token cache, serialized), who signed in and whether with a personal
    account."""

    cache: str = field(repr=False)
    signed_in_as: str
    personal: bool


def configured() -> bool:
    """Whether this Hub has ERPlora's application at Microsoft."""
    return bool(settings.MICROSOFT_CLIENT_ID and settings.MICROSOFT_CLIENT_SECRET)


def _require_application() -> None:
    if not configured():
        logger.error("The Microsoft application is not set up: MICROSOFT_CLIENT_ID or MICROSOFT_CLIENT_SECRET is empty.")
        raise ApplicationRefused()


def _application(client: httpx.Client, cache: msal.SerializableTokenCache | None = None):
    return msal.ConfidentialClientApplication(
        settings.MICROSOFT_CLIENT_ID,
        client_credential=settings.MICROSOFT_CLIENT_SECRET,
        authority=settings.MICROSOFT_AUTHORITY,
        token_cache=cache,
        http_client=client,
        http_cache=HTTP_CACHE,
        instance_discovery=False,
    )


def _first_line(text: str) -> str:
    return next(iter(text.splitlines()), "")


def begin(redirect_uri: str, state: str, kind: str, login_hint: str) -> dict:
    """The flow of a sign-in of a ``kind`` account (``WORK`` or ``PERSONAL``) that returns to ``redirect_uri`` with
    ``state``: ``auth_uri``, Microsoft's page, where whoever signs in chooses their account (``login_hint`` already
    written, if any); the rest is kept for ``redeem``, never shown."""
    _require_application()
    scopes = [*SCOPES, *SHARED_SCOPES] if kind == WORK else list(SCOPES)
    try:
        with httpx.Client(timeout=TIMEOUT) as client:
            return _application(client).initiate_auth_code_flow(
                scopes, redirect_uri=redirect_uri, state=state, prompt="select_account", login_hint=login_hint or None
            )
    except httpx.HTTPError as error:
        raise mailserver.Unreachable(str(error) or type(error).__name__) from error
    except (msal.exceptions.MsalServiceError, ValueError) as error:
        raise mailserver.Unreachable(str(error)) from error


def redeem(flow: dict, returned: dict) -> Grant:
    """The grant of the sign-in ``flow`` from what Microsoft's page ``returned`` (its code, or its refusal, and the
    flow's state)."""
    _require_application()
    if not flow.get("state") or returned.get("state") != flow["state"]:
        raise SignInRefused(EXPIRED)
    if not returned.get("code") and not returned.get("error"):
        raise SignInRefused(EXPIRED)
    cache = msal.SerializableTokenCache()
    try:
        with httpx.Client(timeout=TIMEOUT) as client:
            result = _application(client, cache).acquire_token_by_auth_code_flow(flow, returned)
    except httpx.HTTPError as error:
        raise mailserver.Unreachable(str(error) or type(error).__name__) from error
    except (msal.exceptions.MsalServiceError, ValueError) as error:
        raise mailserver.Unreachable(str(error)) from error
    if "access_token" not in result:
        raise _sign_in_refusal(result)
    claims = result.get("id_token_claims") or {}
    return Grant(cache.serialize(), claims.get("preferred_username", ""), claims.get("tid") == PERSONAL_TENANT)


def _sign_in_refusal(result: dict) -> mailserver.MailServerError:
    error = result.get("error") or ""
    said = _first_line(result.get("error_description") or error)
    if _ADMIN_APPROVAL.search(result.get("error_description") or ""):
        return SignInRefused(ADMIN_APPROVAL, said)
    if error == "access_denied":
        return SignInRefused(DENIED, said)
    if error == "invalid_grant":
        return SignInRefused(EXPIRED, said)
    if error in _MICROSOFT_BUSY or not said:
        return mailserver.Unreachable(said)
    if error in _APPLICATION_REFUSED:
        logger.error("Microsoft refused ERPlora's application (%s): %s", error, said)
        return ApplicationRefused()
    return mailserver.Refused(said)


def admin_consent_url(redirect_uri: str) -> str:
    """Microsoft's page where an administrator approves, for their whole organization, what a work account's sign-in
    asks for; it comes back to ``redirect_uri``."""
    origin = settings.MICROSOFT_AUTHORITY.rstrip("/").rsplit("/", 1)[0]
    scopes = " ".join([*SCOPES, *SHARED_SCOPES, "openid", "profile", "offline_access"])
    query = urlencode({"client_id": settings.MICROSOFT_CLIENT_ID, "scope": scopes, "redirect_uri": redirect_uri})
    return f"{origin}/organizations/v2.0/adminconsent?{query}"


def token(grant: str, *, force: bool = False) -> tuple[str, str | None]:
    """An access token for Graph from ``grant``, renewed when it runs out or ``force`` asks; and the grant renewed,
    when Microsoft renewed it (else ``None``)."""
    _require_application()
    cache = msal.SerializableTokenCache()
    try:
        cache.deserialize(grant)
    except ValueError:
        raise mailserver.PasswordRejected("") from None  # a grant nobody can read: the account is signed in again
    result = _acquired(cache, force)
    if result is None:
        raise mailserver.PasswordRejected("")
    if "access_token" not in result:
        raise _refusal(result)
    return result["access_token"], cache.serialize() if cache.has_state_changed else None


def _acquired(cache: msal.SerializableTokenCache, force: bool) -> dict | None:
    """What msal answers for the account of ``cache``; ``None`` when it has none to renew."""
    try:
        with httpx.Client(timeout=TIMEOUT) as client:
            application = _application(client, cache)
            accounts = application.get_accounts()
            if not accounts:
                return None
            return application.acquire_token_silent_with_error(list(SCOPES), accounts[0], force_refresh=force)
    except httpx.HTTPError as error:
        raise mailserver.Unreachable(str(error) or type(error).__name__) from error
    except (msal.exceptions.MsalServiceError, ValueError) as error:
        # Microsoft failed (a 5xx), or what it answered is not what OAuth answers (no JSON, no sign-in addresses).
        raise mailserver.Unreachable(str(error)) from error


def _refusal(result: dict) -> mailserver.MailServerError:
    error = result.get("error") or ""
    said = _first_line(result.get("error_description") or error)
    if error in _GRANT_REFUSED:
        return mailserver.PasswordRejected(said)
    if error in _APPLICATION_REFUSED:
        logger.error("Microsoft refused ERPlora's application (%s): %s", error, said)
        return ApplicationRefused()
    return mailserver.Unreachable(said)
