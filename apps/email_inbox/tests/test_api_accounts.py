"""The accounts' routes answer as their operations do: the same rows, the same refusals in the error envelope, and the
same permissions, for business A's host."""

import json

import pytest

from apps.email_inbox.models import Account
from apps.email_inbox.tests.conftest import HOST, HUB_DB, make_account

pytestmark = HUB_DB


def get(client, path, **params):
    return client.get(f"/api{path}", params, HTTP_HOST=HOST)


def post(client, path, data):
    return client.post(f"/api{path}", json.dumps(data), content_type="application/json", HTTP_HOST=HOST)


@pytest.fixture
def owner(make_user):
    return make_user("marta", role="hub_owner", first_name="Marta")


@pytest.fixture
def owner_client(client, owner):
    client.force_login(owner)
    return client


def test_settings_list_every_account_with_who_sees_it(owner_client, owner):
    make_account("citas@salon.example", people=(owner.person,), connected_by=owner.person)
    response = get(owner_client, "/email_inbox/accounts", settings="true")
    assert response.status_code == 200
    [row] = response.json()["rows"]
    assert (row["address"], row["people"], row["connected_by"]["name"]) == (
        "citas@salon.example",
        [{"id": str(owner.person.pk), "name": "Marta"}],
        "Marta",
    )
    assert "password_token" not in response.content.decode()


def test_an_employee_reads_no_settings(client, make_user):
    client.force_login(make_user("luis"))
    response = get(client, "/email_inbox/accounts", settings="true")
    assert response.status_code == 403


def test_microsoft_is_refused_on_its_field(owner_client):
    response = post(owner_client, "/email_inbox/accounts/connect", {"address": "ana@outlook.com", "password": "x"})
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "email_inbox.microsoft_unsupported"
    assert error["fields"]["address"] == "Microsoft 365 and Outlook.com accounts cannot be connected yet."


def test_a_wrong_address_is_refused_on_its_field(owner_client):
    response = post(owner_client, "/email_inbox/accounts/discover", {"address": "citas"})
    assert response.status_code == 422
    assert set(response.json()["error"]["fields"]) == {"address"}


def test_who_sees_an_account_and_disconnecting_it(owner_client, owner):
    account = make_account("citas@salon.example", people=(owner.person,), connected_by=owner.person)
    agents = get(owner_client, "/email_inbox/agents", account_id=str(account.pk))
    assert [row["name"] for row in agents.json()["rows"]] == ["Marta"]
    access = post(
        owner_client, "/email_inbox/accounts/access", {"account_id": str(account.pk), "people": [str(owner.person.pk)]}
    )
    assert access.status_code == 200
    gone = post(owner_client, "/email_inbox/accounts/disconnect", {"account_id": str(account.pk)})
    assert (gone.status_code, gone.json()) == (200, {"id": str(account.pk)})
    assert not Account.objects.exists()
