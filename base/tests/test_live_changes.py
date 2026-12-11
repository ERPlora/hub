"""A change of an open ``/api/live`` stream only applies when it comes from the person and the session that opened the
stream, on the same business: what the Hub's context gives ``live.stream_changes`` to compare."""

import pytest
from django.contrib.sessions.backends.db import SessionStore
from django.test import RequestFactory
from live import stream_changes
from live.executor import Stream

from base.models import Membership
from base.operations import HubContextBuilder
from base.tenancy.tests.business import HOST, HUB_DB, A

pytestmark = [HUB_DB, pytest.mark.usefixtures("hub_a")]


def context_of(user, session_key: str):
    request = RequestFactory().get("/api/live", HTTP_HOST=HOST)
    request.user, request.LANGUAGE_CODE = user, "en"
    request.session = SessionStore(session_key)
    return HubContextBuilder().from_request(request)


@pytest.fixture
def ana(django_user_model):
    user = django_user_model.objects.create_user(username="ana", password="pw")
    Membership.objects.create(user=user, host=A.key, role=Membership.Role.OWNER)
    return user


def new_session() -> str:
    session = SessionStore()
    session.create()
    return session.session_key


def test_a_change_from_the_session_that_opened_the_stream_applies_and_from_another_one_does_not(ana):
    opened_with = new_session()
    stream = Stream(context_of(ana, opened_with))
    owner = stream_changes.owner_of(stream.ctx)

    mine = stream_changes.notice({"seq": 1, "add": [], "remove": []}, context_of(ana, opened_with))
    other_tab = stream_changes.notice({"seq": 1, "add": [], "remove": []}, context_of(ana, new_session()))

    assert mine["owner"] == owner
    assert other_tab["owner"] != owner
