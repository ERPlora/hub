"""The language a signed-in person works in on a business: the one they chose in «My profile», else the business's.

Django speaks the language of the browser's cookie (``LocaleMiddleware``), and a cookie only changes on an answer to
that browser: another device of the same person, or a business whose language changed on erplora.com, would go on in
the language from before, also after reloading. So each request of a signed-in person in a business speaks the
language kept in their profile, as Django's documentation suggests for a language stored with the user, and without
one the business's, which is what «Use the business's language» means. The cookie only rules without a session, or
in a business without a language.
"""

from django.http import HttpRequest, HttpResponseBase
from django.utils import translation
from django.utils.deprecation import MiddlewareMixin

from base import queries
from base.chosen_language import supported_language
from base.middleware import HubDatabaseMiddleware
from base.tenancy.limits import HubBusy


class ProfileLanguageMiddleware(MiddlewareMixin):
    """Placed right after ``SessionHostMiddleware``: in a business, with the person's session already checked."""

    def process_request(self, request: HttpRequest) -> HttpResponseBase | None:
        if getattr(request, "hub", None) is None or not request.user.is_authenticated:
            return None
        try:
            language = supported_language(queries.profile.chosen_language(request.user.get_username()) or request.hub.language)
        except HubBusy as busy:
            # It reads the business's database before any view, and what it raises never reaches
            # HubDatabaseMiddleware.process_exception: the same 503 the view would have answered.
            return HubDatabaseMiddleware._busy(request, busy)
        if language is not None:
            translation.activate(language)
            request.LANGUAGE_CODE = language
        return None
