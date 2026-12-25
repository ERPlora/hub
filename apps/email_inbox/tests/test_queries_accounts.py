"""What is read of the accounts: each person's in the inbox with their unread conversations, all of them in Settings
with who sees them and their servers (never the password), the accounts a person may send from, the people who see an
account, and the bell's count of accounts whose password was refused."""

import pytest
from django.apps import apps
from django.utils import translation
from live.context import OperationContext, system_context
from live.errors import NotFound, PermissionDenied

from apps.email_inbox.models import Account, View
from apps.email_inbox.tests.conftest import (
    HUB_DB,
    as_person,
    ctx_for,
    make_account,
    make_conversation,
    make_microsoft_account,
    run,
)
from base.tenancy.tests.business import A

pytestmark = HUB_DB


@pytest.fixture
def owner(make_user):
    return make_user("marta", role="hub_owner", first_name="Marta")


@pytest.fixture
def luis(make_user):
    return make_user("luis", first_name="Luis", email="luis@salon.example")


# The inbox's accounts


def test_a_person_sees_the_accounts_they_have_access_to_with_their_unread(owner, luis):
    citas = make_account("citas@salon.example", people=(owner.person, luis.person))
    make_account("pedidos@salon.example", people=(owner.person,))
    make_conversation(citas, "ana@cliente.example", unread_count=2)
    make_conversation(citas, "eva@cliente.example", unread_count=1)
    make_conversation(citas, "news@shop.example", unread_count=4, view=View.OTHER)
    make_conversation(citas, "rosa@cliente.example", unread_count=0)
    rows = run("email_inbox.account.list", {}, as_person(luis)).rows
    assert [(row.address, row.unread, row.status) for row in rows] == [("citas@salon.example", 2, "connected")]
    assert rows[0].people is None and rows[0].imap_host is None


def test_the_accounts_come_as_they_were_connected(owner):
    make_account("pedidos@salon.example", people=(owner.person,))
    make_account("citas@salon.example", people=(owner.person,))
    rows = run("email_inbox.account.list", {}, as_person(owner, "hub_owner")).rows
    assert [row.address for row in rows] == ["pedidos@salon.example", "citas@salon.example"]


def test_the_inbox_says_whether_the_business_has_accounts_beyond_the_persons(owner, luis):
    assert run("email_inbox.account.list", {}, as_person(luis)).any_connected is False
    make_account("citas@salon.example", people=(owner.person,))
    out = run("email_inbox.account.list", {}, as_person(luis))
    assert out.rows == []
    assert out.any_connected is True


def test_nobody_reaches_no_account():
    make_account("citas@salon.example")
    assert run("email_inbox.account.list", {}, ctx_for(actor=None)).rows == []


# Settings


def test_settings_show_every_account_with_who_sees_it_and_its_servers(owner, luis):
    make_account("citas@salon.example", people=(owner.person, luis.person), connected_by=owner.person)
    make_account("pedidos@salon.example")
    rows = run("email_inbox.account.list", {"settings": True}, as_person(owner, "hub_owner")).rows
    first = rows[0]
    assert [row.address for row in rows] == ["citas@salon.example", "pedidos@salon.example"]
    assert sorted(person.name for person in first.people) == ["Luis", "Marta"]
    assert (first.connected_by.name, first.imap_host, first.imap_port, first.smtp_security) == (
        "Marta", "imap.salon.example", 993, "ssl"
    )
    assert rows[1].people == [] and rows[1].connected_by is None


def test_no_output_carries_the_password(owner):
    make_account("citas@salon.example", people=(owner.person,), password_token="sealed-secret")
    out = run("email_inbox.account.list", {"settings": True}, as_person(owner, "hub_owner"))
    assert "sealed-secret" not in out.model_dump_json()
    assert "password" not in out.model_dump_json()


def test_settings_show_a_microsoft_account_with_no_servers_and_never_its_grant(owner):
    make_microsoft_account("the grant", "ana@salon.example", people=(owner.person,), connected_by=owner.person)

    out = run("email_inbox.account.list", {"settings": True}, as_person(owner, "hub_owner"))

    [row] = out.rows
    assert (row.address, row.imap_host, row.imap_port, row.imap_security, row.smtp_port) == (
        "ana@salon.example", None, None, None, None
    )
    assert (row.transport, row.signed_in_as) == ("graph", "ana@salon.example")
    assert Account.objects.get().grant_token not in out.model_dump_json()
    assert "grant" not in out.model_dump_json()


def test_the_inbox_says_how_an_account_is_reached_but_not_who_signed_it_in(owner):
    make_microsoft_account("the grant", "citas@salon.example", people=(owner.person,), signed_in_as="ana@salon.example")
    make_account("pedidos@salon.example", people=(owner.person,))

    rows = run("email_inbox.account.list", {}, as_person(owner, "hub_owner")).rows

    assert {(row.address, row.transport, row.signed_in_as) for row in rows} == {
        ("citas@salon.example", "graph", None),
        ("pedidos@salon.example", "imap", None),
    }


def test_settings_are_for_who_configures(luis):
    with pytest.raises(PermissionDenied):
        run("email_inbox.account.list", {"settings": True}, as_person(luis, "hub_manager"))


# The accounts a person may send from


def test_a_person_sends_from_the_accounts_they_see(owner, luis):
    make_account("citas@salon.example", people=(luis.person,))
    make_account("pedidos@salon.example", people=(owner.person,))
    make_microsoft_account("grant", "reservas@salon.example", people=(luis.person,))
    rows = run("email_inbox.account.senders", {}, as_person(luis)).rows
    assert sorted((row.address, row.status, row.transport) for row in rows) == [
        ("citas@salon.example", "connected", "imap"),
        ("reservas@salon.example", "connected", "graph"),
    ]


def test_without_answering_a_person_sends_from_none(luis):
    make_account("citas@salon.example", people=(luis.person,))
    reader = OperationContext(scope=A, actor=luis, permissions=frozenset({"email_inbox.view"}), language="en")
    assert run("email_inbox.account.senders", {}, reader).rows == []


# Who sees an account (agents)


def test_the_people_who_see_an_account_by_their_name(owner, luis, make_user):
    make_user("eva", first_name="Eva")
    account = make_account("citas@salon.example", people=(owner.person, luis.person))
    out = run("email_inbox.agent.list", {"account_id": str(account.pk)}, as_person(luis))
    assert [(row.name, row.role) for row in out.rows] == [("Luis", "hub_employee"), ("Marta", "hub_owner")]
    assert out.total == 2


def test_the_people_of_an_account_out_of_reach_are_not_found(owner, luis):
    account = make_account("citas@salon.example", people=(owner.person,))
    with pytest.raises(NotFound):
        run("email_inbox.agent.list", {"account_id": str(account.pk)}, as_person(luis))


def test_without_an_account_the_whole_team_for_who_configures(owner, luis):
    out = run("email_inbox.agent.list", {"search": "lu"}, as_person(owner, "hub_owner"))
    assert [row.name for row in out.rows] == ["Luis"]
    with pytest.raises(PermissionDenied) as refused:
        run("email_inbox.agent.list", {}, as_person(luis, "hub_manager"))
    assert refused.value.permission == "email_inbox.configure"


# The bell


def test_the_bell_counts_the_accounts_whose_password_was_refused(owner, luis):
    make_account("citas@salon.example", status=Account.Status.PASSWORD_REJECTED)
    make_account("pedidos@salon.example", status=Account.Status.UNREACHABLE)
    make_microsoft_account("the grant", "ana@outlook.com", status=Account.Status.PASSWORD_REJECTED)
    assert run("email_inbox.account.count_rejected", {}, as_person(owner, "hub_owner")).count == 1
    with pytest.raises(PermissionDenied):
        run("email_inbox.account.count_rejected", {}, as_person(luis))


def test_the_bell_counts_apart_the_microsoft_accounts_to_sign_in_again(owner, luis):
    make_microsoft_account("the grant", "ana@outlook.com", status=Account.Status.PASSWORD_REJECTED)
    make_microsoft_account("the grant", "citas@salon.example", status=Account.Status.CONNECTED)
    make_account("pedidos@salon.example", status=Account.Status.PASSWORD_REJECTED)
    assert run("email_inbox.account.count_signed_out", {}, as_person(owner, "hub_owner")).count == 1
    with pytest.raises(PermissionDenied):
        run("email_inbox.account.count_signed_out", {}, as_person(luis))


def test_the_platform_reads_every_account():
    make_account("citas@salon.example")
    assert len(run("email_inbox.account.list", {}, system_context(A)).rows) == 1


def test_the_bell_counter_leads_who_configures_to_settings():
    [counter] = [row for row in apps.get_app_config("email_inbox").bell if row.key == "password_rejected"]
    assert (counter.key, counter.operation, counter.route, counter.permission) == (
        "password_rejected",
        "email_inbox.account.count_rejected",
        "/email_inbox/settings",
        "email_inbox.configure",
    )
    assert {"email_inbox.account.synced", "email_inbox.account.updated"} <= set(counter.refresh_on)
    assert str(counter.title % {"count": 2}) == "2 email accounts no longer take their password"
    with translation.override("es"):
        assert str(counter.title % {"count": 1}) == "1 cuenta de correo ha dejado de aceptar la contraseña"
        assert str(counter.action_label) == "Ir a Ajustes"



def test_the_bell_asks_to_sign_in_with_microsoft_again_in_its_own_words():
    [counter] = [row for row in apps.get_app_config("email_inbox").bell if row.key == "microsoft_signed_out"]
    assert (counter.key, counter.operation, counter.route, counter.permission) == (
        "microsoft_signed_out",
        "email_inbox.account.count_signed_out",
        "/email_inbox/settings",
        "email_inbox.configure",
    )
    assert {"email_inbox.account.synced", "email_inbox.account.updated"} <= set(counter.refresh_on)
    assert str(counter.title % {"count": 2}) == "2 Microsoft email accounts ask to sign in with Microsoft again"
    with translation.override("es"):
        assert str(counter.title % {"count": 1}) == "1 cuenta de correo de Microsoft pide volver a iniciar sesión con Microsoft"
        assert counter.body % {"count": 1} == "Hasta que se vuelva a iniciar sesión, no llega su correo ni sale nada desde ella."


# One account, by its id


def test_an_account_is_read_by_its_id_as_the_inbox_lists_it(owner, luis):
    citas = make_account("citas@salon.example", people=(luis.person,))
    make_conversation(citas, "ana@cliente.example", unread_count=1)
    account = run("email_inbox.account.get", {"id": str(citas.id)}, as_person(luis))
    assert account == run("email_inbox.account.list", {}, as_person(luis)).rows[0]
    assert (account.address, account.unread) == ("citas@salon.example", 1)


def test_an_account_out_of_a_persons_list_is_not_found_but_to_whoever_configures(owner, luis):
    info = make_account("info@salon.example")
    with pytest.raises(NotFound) as excinfo:
        run("email_inbox.account.get", {"id": str(info.id)}, as_person(luis))
    assert excinfo.value.code == "email_inbox.no_access"
    seen = run("email_inbox.account.get", {"id": str(info.id)}, as_person(owner, "hub_owner"))
    assert seen.address == "info@salon.example"


def test_an_account_that_is_gone_is_not_found_to_whoever_configures(owner):
    with pytest.raises(NotFound) as excinfo:
        run("email_inbox.account.get", {"id": "0190f5a8-7b1c-7d2e-8f3a-4b5c6d7e8f90"}, as_person(owner, "hub_owner"))
    assert excinfo.value.code == "email_inbox.no_access"
