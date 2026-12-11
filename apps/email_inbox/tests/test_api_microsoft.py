"""Signing in with Microsoft through the Hub's routes and the platform's return, as a browser does it: the attempt kept
in that browser's session between the two routes, and Microsoft's answer handed back to the business's Settings."""

import json
from urllib.parse import parse_qs, urlsplit

import pytest
from django.test import Client

from apps.email_inbox.models import Account
from apps.email_inbox.tests.conftest import HOST, HUB_DB_COMMITTED
from apps.email_inbox.tests.fake_microsoft import fake_microsoft

#: The fixture this module takes from the fake Microsoft.
__all__ = ["fake_microsoft"]

# The sign-in reads the business apart, on a connection of its own: it sees what was committed.
pytestmark = HUB_DB_COMMITTED

ADDRESS = "citas@salon.example"
PLATFORM = "hubs.localhost"


def post(client, path, data):
    return client.post(f"/api{path}", json.dumps(data), content_type="application/json", HTTP_HOST=HOST)


@pytest.fixture
def owner(make_user):
    return make_user("marta", role="hub_owner", first_name="Marta")


@pytest.fixture
def owner_client(client, owner):
    client.force_login(owner)
    return client


def test_signing_in_and_coming_back_keeps_the_attempt_in_the_browsers_session(owner_client, fake_microsoft):
    started = post(owner_client, "/email_inbox/accounts/microsoft/sign-in", {"address": ADDRESS})
    assert started.status_code == 200, started.json()

    connected = post(
        owner_client, "/email_inbox/accounts/microsoft/connect", fake_microsoft.authorize(started.json()["url"], ADDRESS)
    )

    assert connected.status_code == 200, connected.json()
    assert set(connected.json()) == {"id", "address", "status", "reconnected"}
    assert Account.objects.get().transport == "graph"


def test_microsofts_answer_comes_back_through_the_platform_to_the_businesss_settings(owner_client, fake_microsoft):
    url = post(owner_client, "/email_inbox/accounts/microsoft/sign-in", {"address": ADDRESS}).json()["url"]
    answered = fake_microsoft.authorize(url, ADDRESS)

    back = Client().get("/auth/microsoft/callback", answered, HTTP_HOST=PLATFORM)

    target = urlsplit(back["Location"])
    assert (back.status_code, target.netloc, target.path) == (302, HOST, "/email_inbox/settings")
    sent = {key.removeprefix("microsoft_"): values[0] for key, values in parse_qs(target.query).items()}
    connected = post(owner_client, "/email_inbox/accounts/microsoft/connect", sent)
    assert connected.status_code == 200, connected.json()


def test_another_browser_of_the_same_person_does_not_come_back_with_it(owner_client, owner, fake_microsoft):
    url = post(owner_client, "/email_inbox/accounts/microsoft/sign-in", {"address": ADDRESS}).json()["url"]
    other = Client()
    other.force_login(owner)

    refused = post(other, "/email_inbox/accounts/microsoft/connect", fake_microsoft.authorize(url, ADDRESS))

    assert (refused.status_code, refused.json()["error"]["code"]) == (409, "email_inbox.microsoft_expired")
    assert not Account.objects.exists()
