"""The jump of a browser of a hub to erplora.com's sign-in, and what it asks of erplora.com's own session there."""

from django.http import HttpRequest, HttpResponseRedirect

from base import auth, queries
from base.services import sessions


def account_jump(
    request: HttpRequest, slug: str, next_path: str, error: str | None = None, *, sign_in_again: bool = False
) -> HttpResponseRedirect:
    """The jump to erplora.com's sign-in for this hub. From a till, erplora.com keeps no session after it and, from
    «Enter with your account» (``sign_in_again``), asks for the credentials again. A device the business removed is
    always asked for them, until somebody signs in on it and it becomes a new one."""
    till = queries.access.is_till(request, slug)
    asks = {}
    if (till and sign_in_again) or queries.devices.was_removed(request):
        asks |= auth.SIGN_IN_AGAIN
    if till:
        asks |= auth.TILL_JUMP
    return auth.login_redirect(slug, next_path, error=error, asks=asks)


def opens_as_whoever_is_in(request: HttpRequest) -> bool:
    """Whether ``/auth/login`` was reached from a page of this hub itself («Log in» on its website, the shell's gate).
    From anywhere else (erplora.com's «Open», an invitation) the person who comes may be another one. An installed web
    app or another app opens the address with no page behind it (``none``), so that is «anywhere else» too."""
    return request.headers.get("Sec-Fetch-Site") == "same-origin"


def is_in_already(request: HttpRequest, user: auth.RedeemedUser) -> bool:
    """Whether the person of erplora.com's code is the one whose session this browser has open."""
    return request.user.get_username() == sessions.username_for(user.user_id)
