"""The jump of a browser of a hub to erplora.com's sign-in, and what it asks of erplora.com's own session there."""

from django.http import HttpRequest, HttpResponseRedirect

from base import auth, queries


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
