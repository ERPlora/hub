"""``SessionMiddleware``: Django's, but only a page load forgets the cookie of a session that is gone."""

from django.conf import settings
from django.contrib.sessions.middleware import SessionMiddleware as DjangoSessionMiddleware
from django.http import HttpRequest, HttpResponse

from base.middleware import wants_envelope


class SessionMiddleware(DjangoSessionMiddleware):
    """Django forgets the cookie of a session that is gone (revoked, expired, its device removed) in the first answer
    that reads it. The page load reads it to tell that the session ended (``base.auth_views.access_page_url``), but an
    open page hears the end first, by a call (its live stream's reconnection, any call that gets the 401), and then
    reloads: had that call's answer forgotten the cookie, the reload would have nothing left to tell. So a call keeps
    it, and the page load forgets it. A call that ends the session itself (signing out) modifies it, and still does."""

    def process_response(self, request: HttpRequest, response: HttpResponse) -> HttpResponse:
        response = super().process_response(request, response)
        session = getattr(request, "session", None)
        if session is None or session.modified or not wants_envelope(request):
            return response
        morsel = response.cookies.get(settings.SESSION_COOKIE_NAME)
        if morsel is not None and morsel.value == "":
            del response.cookies[settings.SESSION_COOKIE_NAME]
        return response
