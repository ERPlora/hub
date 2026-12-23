"""The cookie of a session that is gone is forgotten by the next page load, never by a call.

The page load is where a till says that its session ended (``notice=ended``, BASE-F58): it reads that cookie. An open
page hears the end first, by a call (its live stream's reconnection, any call that gets the 401) and reloads, so that
call's answer leaves the cookie for it. A call that ends the session itself (signing out) still forgets it.

The hub is ``hub_a``, on a database of its own as every business is.
"""

import pytest
from django.conf import settings
from django.contrib.sessions.models import Session

from base.tests.test_auth_views import A, HOST, ON_HUB_A

pytestmark = ON_HUB_A
COOKIE = settings.SESSION_COOKIE_NAME


@pytest.fixture
def ended(client, make_user, saas):
    """A browser whose session ended while it held its cookie."""
    client.force_login(make_user("saas:1", host=A, first_name="Ana"))
    Session.objects.all().delete()
    return client


def forgets(response) -> bool:
    morsel = response.cookies.get(COOKIE)
    return morsel is not None and morsel.value == "" and morsel["max-age"] == 0


@pytest.mark.parametrize(("method", "path"), [("get", "/api/live"), ("get", "/api/me"), ("post", "/api/live")])
def test_a_call_leaves_the_cookie_of_a_session_that_is_gone(ended, method, path):
    response = getattr(ended, method)(path, HTTP_HOST=HOST, HTTP_ACCEPT="application/json")
    assert COOKIE not in response.cookies


def test_the_next_page_load_forgets_it(ended):
    assert forgets(ended.get("/sale/pos", HTTP_HOST=HOST, HTTP_ACCEPT="text/html"))


def test_a_call_that_signs_out_forgets_its_own(client, make_user, saas):
    client.force_login(make_user("saas:1", host=A, first_name="Ana"))
    assert forgets(client.post("/auth/logout", HTTP_HOST=HOST, HTTP_ACCEPT="*/*"))
