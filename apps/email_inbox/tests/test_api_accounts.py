"""The accounts' routes answer as their operations do: the same rows, the same refusals in the error envelope, and the
same permissions, for business A's host."""

import json

from apps.email_inbox.models import Account
from apps.email_inbox.tests.conftest import HOST, HUB_DB, make_account, post

pytestmark = HUB_DB


def get(client, path, **params):
    return client.get(f"/api{path}", params, HTTP_HOST=HOST)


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


def test_an_empty_password_and_a_wrong_address_are_said_on_their_fields_in_spanish(owner_client):
    response = owner_client.post(
        "/api/email_inbox/accounts/connect",
        json.dumps({"address": "zza4-qa", "password": ""}),
        content_type="application/json",
        HTTP_HOST=HOST,
        HTTP_ACCEPT_LANGUAGE="es",
    )
    assert response.status_code == 422
    assert response.json()["error"]["fields"] == {
        "address": "Escribe un correo electrónico válido.",
        "password": "Este campo es obligatorio.",
    }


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
