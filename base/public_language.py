"""The language the business's public pages speak to a visitor without a session: its website, and the pages its apps
give on its address (booking, ordering, the menus, the chat), with their calls.

It is the first language of the visitor's browser (``Accept-Language``) the Hub speaks, never a cookie, and Spanish
when the browser asks for none of them: a search engine asks for none, and the businesses on ERPlora speak Spanish.
A signed-in person keeps the language of their session, as on every other page.
"""

from collections.abc import Callable
from functools import wraps

from django.http import HttpRequest, HttpResponse
from django.utils import translation
from django.utils.translation import get_supported_language_variant
from django.utils.translation.trans_real import parse_accept_lang_header

FALLBACK = "es"


def visitor_language(request: HttpRequest) -> str:
    """The first language of ``Accept-Language`` the Hub speaks, else :data:`FALLBACK`."""
    for code, _quality in parse_accept_lang_header(request.headers.get("Accept-Language", "")):
        try:
            return get_supported_language_variant(code)
        except LookupError:
            continue
    return get_supported_language_variant(FALLBACK)


def in_visitor_language(view: Callable[..., HttpResponse]) -> Callable[..., HttpResponse]:
    """``view``, which speaks to a visitor without a session in :func:`visitor_language`."""

    @wraps(view)
    def spoken(request: HttpRequest, *args, **kwargs) -> HttpResponse:
        if not request.user.is_authenticated:
            language = visitor_language(request)
            # As LocaleMiddleware does: active for the rest of the request, its Content-Language included.
            translation.activate(language)
            request.LANGUAGE_CODE = language
        return view(request, *args, **kwargs)

    return spoken
