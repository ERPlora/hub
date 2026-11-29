"""An entry held in the browser's session while the person decides whether to sign another device out (BASE-F57).

It is read back only on the hub it was made on and for five minutes; taking it forgets it. Leaving it on a browser
nobody is signed in on empties that session, so its cookie goes and the Access page never says a session ended; over
someone's session (a till's «Switch user») it never shortens nor ends that session.
"""

import datetime as dt

import pytest
from django.contrib.auth.models import AnonymousUser
from django.contrib.sessions.middleware import SessionMiddleware
from django.test import RequestFactory
from django.utils import timezone

from base import entry_hold

pytestmark = pytest.mark.django_db

ENTRY = {"kind": "account", "next": "/sale/pos"}


def a_request(user=None):
    request = RequestFactory().get("/")
    SessionMiddleware(lambda r: None).process_request(request)
    request.user = user or AnonymousUser()
    return request


def test_an_entry_held_is_read_back_on_its_hub_only():
    request = a_request()
    entry_hold.hold(request, "tenant-a", ENTRY)
    held = entry_hold.held(request, "tenant-a")
    assert (held["kind"], held["next"], held["hub"]) == ("account", "/sale/pos", "tenant-a")
    assert entry_hold.held(request, "tenant-b") is None


def test_it_lasts_five_minutes(monkeypatch):
    request = a_request()
    entry_hold.hold(request, "tenant-a", ENTRY)
    assert request.session.get_expiry_age() == entry_hold.HOLD_SECONDS == 300
    later = timezone.now() + dt.timedelta(seconds=entry_hold.HOLD_SECONDS + 1)
    monkeypatch.setattr(timezone, "now", lambda: later)
    assert entry_hold.held(request, "tenant-a") is None


def test_taking_it_forgets_it():
    request = a_request()
    entry_hold.hold(request, "tenant-a", ENTRY)
    assert entry_hold.take(request, "tenant-a")["next"] == "/sale/pos"
    assert entry_hold.take(request, "tenant-a") is None


def test_leaving_it_on_a_browser_nobody_is_signed_in_on_empties_its_session():
    request = a_request()
    entry_hold.hold(request, "tenant-a", ENTRY)
    request.session.save()
    entry_hold.leave(request)
    assert request.session.is_empty()


def test_over_someone_s_session_it_never_shortens_nor_ends_it(make_user):
    request = a_request(make_user("saas:1"))
    request.session["someone"] = "in"
    request.session.set_expiry(12 * 3600)
    entry_hold.hold(request, "tenant-a", ENTRY)
    assert request.session.get_expiry_age() == 12 * 3600
    entry_hold.leave(request)
    assert request.session["someone"] == "in"
    assert entry_hold.held(request, "tenant-a") is None
