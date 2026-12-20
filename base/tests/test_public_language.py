"""The language the business's public pages speak to a visitor without a session: the first one of the visitor's
browser the Hub speaks, else Spanish (a search engine asks for none)."""

from types import SimpleNamespace

import pytest
from django.contrib.auth.models import AnonymousUser
from django.http import HttpResponse
from django.test import RequestFactory
from django.utils import translation

from base.public_language import in_visitor_language, visitor_language


def asking(accept_language: str | None):
    headers = {} if accept_language is None else {"HTTP_ACCEPT_LANGUAGE": accept_language}
    return RequestFactory().get("/", **headers)


@pytest.mark.parametrize(
    ("accept_language", "expected"),
    [
        (None, "es"),
        ("", "es"),
        ("de", "es"),
        ("*", "es"),
        ("en", "en"),
        ("en-GB,en;q=0.9", "en"),
        ("es-ES,es;q=0.9", "es"),
        ("de-DE,de;q=0.9,en;q=0.8", "en"),
        ("fr, *;q=0.5, en;q=0.1", "en"),
    ],
)
def test_the_visitor_gets_the_first_language_of_its_browser_the_hub_speaks_else_spanish(accept_language, expected):
    assert visitor_language(asking(accept_language)) == expected


def spoken(request):
    """A view answering the language it runs in and the one its request says."""
    return HttpResponse(f"{translation.get_language()} {request.LANGUAGE_CODE}")


def test_a_view_speaks_to_a_visitor_without_a_session_in_the_visitor_s_language():
    request = asking(None)
    request.user, request.LANGUAGE_CODE = AnonymousUser(), "en"
    assert in_visitor_language(spoken)(request).content == b"es es"
    assert translation.get_language() == "es"


def test_a_signed_in_person_keeps_the_language_of_their_session():
    request = asking("en")
    request.user, request.LANGUAGE_CODE = SimpleNamespace(is_authenticated=True), "es"
    with translation.override("es"):
        assert in_visitor_language(spoken)(request).content == b"es es"
