"""ERPlora's application at Microsoft: the access tokens with which a Microsoft mailbox is read and sent from through
Graph (``graph``), and what Microsoft's refusals mean for its account.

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

import httpx
import msal
from django.conf import settings
from django.utils.translation import gettext_lazy as _

from apps.email_inbox import mailserver

logger = logging.getLogger(__name__)

#: What a renewed access token asks for. It carries every permission the account's grant has, the shared mailboxes'
#: included: these two are the ones every grant has.
SCOPES = ("https://graph.microsoft.com/Mail.ReadWrite", "https://graph.microsoft.com/Mail.Send")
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


def configured() -> bool:
    """Whether this Hub has ERPlora's application at Microsoft."""
    return bool(settings.MICROSOFT_CLIENT_ID and settings.MICROSOFT_CLIENT_SECRET)


def token(grant: str, *, force: bool = False) -> tuple[str, str | None]:
    """An access token for Graph from ``grant``, renewed when it runs out or ``force`` asks; and the grant renewed,
    when Microsoft renewed it (else ``None``)."""
    if not configured():
        logger.error("The Microsoft application is not set up: MICROSOFT_CLIENT_ID or MICROSOFT_CLIENT_SECRET is empty.")
        raise ApplicationRefused()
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
            application = msal.ConfidentialClientApplication(
                settings.MICROSOFT_CLIENT_ID,
                client_credential=settings.MICROSOFT_CLIENT_SECRET,
                authority=settings.MICROSOFT_AUTHORITY,
                token_cache=cache,
                http_client=client,
                http_cache=HTTP_CACHE,
                instance_discovery=False,
            )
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
    said = next(iter((result.get("error_description") or error).splitlines()), "")
    if error in _GRANT_REFUSED:
        return mailserver.PasswordRejected(said)
    if error in _APPLICATION_REFUSED:
        logger.error("Microsoft refused ERPlora's application (%s): %s", error, said)
        return ApplicationRefused()
    return mailserver.Unreachable(said)
