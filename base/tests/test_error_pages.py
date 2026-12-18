"""The page a visitor gets when an address does not exist, is refused or fails: ERPlora's, in their language, never the
one Django writes when it finds no template of ours, which says «Not Found» or «Server Error (500)» in English whatever
the language. The chat page of a business that turned the Chat off answered so, to a customer with the browser in
Spanish."""

import pytest
from django.core.exceptions import PermissionDenied, SuspiciousOperation
from django.http import Http404
from django.utils import translation
from django.views import defaults

from base.tenancy.tests.business import HOST, HUB_DB
from base.tests.test_public_door import PAGE, turn_off

#: What Django writes in its own pages, in English, when it finds no template of ours.
DJANGO_S_OWN = ("Bad Request (400)", "403 Forbidden", "Not Found", "Server Error (500)")

#: The way out of every one of them, in English and in Spanish.
HOME = ("Go to the home page", "Ir a la página de inicio")

#: Each error page Django can answer with: its view, what it is called with, its status and its title.
ERROR_PAGES = [
    (defaults.bad_request, SuspiciousOperation(), 400, ("The page could not be opened", "No se ha podido abrir la página")),
    (defaults.permission_denied, PermissionDenied(), 403, ("You cannot open this page", "No puedes abrir esta página")),
    (defaults.page_not_found, Http404(), 404, ("This page does not exist", "Esta página no existe")),
    (defaults.server_error, None, 500, ("Something went wrong", "Algo ha fallado")),
]


def rendered(view, exception, rf) -> tuple[int, str]:
    request = rf.get("/somewhere")
    response = view(request) if exception is None else view(request, exception)
    return response.status_code, response.content.decode()


@pytest.mark.parametrize(("view", "exception", "status", "titles"), ERROR_PAGES)
@pytest.mark.parametrize(("language", "at"), [("en", 0), ("es", 1)])
def test_every_error_page_django_answers_with_is_erplora_s_in_the_person_s_language(
    rf, view, exception, status, titles, language, at
):
    with translation.override(language):
        answered, page = rendered(view, exception, rf)

    assert answered == status
    assert f'<html lang="{language}">' in page
    assert f"<h1>{titles[at]}</h1>" in page
    assert f'<a href="/">{HOME[at]}</a>' in page
    assert [own for own in DJANGO_S_OWN if own in page] == []


@pytest.mark.usefixtures("spa_manifest")
@HUB_DB
def test_the_page_of_an_app_turned_off_says_it_does_not_exist_in_the_visitor_s_language(client, hub_a):
    turn_off(hub_a)

    response = client.get(PAGE, HTTP_HOST=HOST, HTTP_ACCEPT="text/html", HTTP_ACCEPT_LANGUAGE="es-ES,es;q=0.9")

    page = response.content.decode()
    assert response.status_code == 404
    assert '<html lang="es">' in page
    assert "<h1>Esta página no existe</h1>" in page
    assert "Not Found" not in page
