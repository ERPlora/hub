"""Connecting, correcting and disconnecting an account, who sees it and which one the chat uses (EMAIL_INBOX-F01–F04):
each tried against the fake mail servers before anything is kept, the password always sealed and never shown, and
what the server said shown as it said it."""

import logging
import socket

import httpx
import pytest
import respx
from django.utils import timezone, translation
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live.errors import NotFound, OperationError, PermissionDenied
from live.operations import current_alias

from apps.email_inbox import credentials, events, mailserver
from apps.email_inbox.models import Account, AccountAccess, Conversation
from apps.email_inbox.tests.conftest import (
    HUB_DB,
    PUBLIC,
    as_person,
    ctx_for,
    events as recorded,
    make_account,
    make_conversation,
    requested,
    run,
)
from apps.email_inbox.tests.fake_mail import fake_mail, fake_mail_certificate
from base.api_keys import KeyCaller
from base.models import Hub, HubUser
from base.tenancy.tests.business import A

#: The fixtures this module takes from the fake servers.
__all__ = ["fake_mail", "fake_mail_certificate"]

pytestmark = HUB_DB

ADDRESS = "citas@salon.example"
PASSWORD = "app-password"


@pytest.fixture
def owner(make_user):
    return make_user("marta", role="hub_owner", first_name="Marta")


def connect(fake_mail, ctx, address=ADDRESS, password=PASSWORD, security="ssl", **changes):
    payload = {"address": address, "password": password, **fake_mail.account_fields(address, security), **changes}
    return run("email_inbox.account.connect", payload, ctx)


def closed_port() -> int:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


# Connecting (F01)


@pytest.mark.parametrize("security", ["ssl", "starttls"])
def test_connecting_tries_both_servers_and_keeps_the_account_to_read_now(fake_mail, mailbox, owner, security):
    before = timezone.now()
    out = connect(fake_mail, as_person(owner, "hub_owner"), security=security)
    account = Account.objects.get()
    assert (out.id, out.address) == (account.pk, ADDRESS)
    assert (account.status, account.is_gmail, account.imap_security, account.smtp_security) == (
        "importing", False, security, security
    )
    assert before <= account.sync_due_at <= timezone.now()
    assert account.connected_by == HubUser.objects.get(username=owner.username)
    assert credentials.unseal(account.password_token) == PASSWORD != account.password_token
    assert list(AccountAccess.objects.values_list("person__username", flat=True)) == [owner.username]
    assert recorded(events.ACCOUNT_CONNECTED) == [{"id": str(account.pk)}]
    assert "LOGIN" in [command.name for command in fake_mail.commands]


def test_the_password_shows_nowhere(fake_mail, mailbox, owner, caplog):
    with caplog.at_level(logging.DEBUG):
        out = connect(fake_mail, as_person(owner, "hub_owner"))
    assert PASSWORD not in out.model_dump_json()
    assert PASSWORD not in caplog.text
    assert PASSWORD not in str(recorded(events.ACCOUNT_CONNECTED))


@pytest.fixture
def last_statements(monkeypatch):
    """The last statement the business's database had got each time the servers were tried."""
    tried = mailserver.probe
    statements = CaptureQueriesContext(connections[current_alias()])
    seen: list[str] = []

    def probe(*args):
        seen.append(statements.captured_queries[-1]["sql"])
        return tried(*args)

    monkeypatch.setattr(mailserver, "probe", probe)
    with statements:
        yield seen


def test_nothing_of_the_business_is_locked_while_the_servers_answer(fake_mail, mailbox, owner, last_statements):
    # In a test the operation's transaction opens as a SAVEPOINT; in production it opens with its first statement.
    connect(fake_mail, as_person(owner, "hub_owner"))
    update(fake_mail, as_person(owner, "hub_owner"), Account.objects.get())
    connected, corrected = last_statements
    assert connected.startswith("SAVEPOINT")
    # Correcting only asks first, unlocked, whether the account is a Microsoft one, which takes no password.
    assert corrected.startswith("SELECT") and '"transport"' in corrected and "FOR UPDATE" not in corrected


def test_a_refused_password_says_what_the_server_said_and_connects_nothing(fake_mail, mailbox, owner):
    with pytest.raises(OperationError) as refused:
        connect(fake_mail, as_person(owner, "hub_owner"), password="old-password")
    assert (refused.value.code, refused.value.status) == ("email_inbox.password_rejected", 409)
    assert refused.value.message == "The server does not take the password: Invalid credentials (Failure)"
    assert (Account.objects.count(), recorded(events.ACCOUNT_CONNECTED)) == (0, [])


def test_a_refused_login_to_send_connects_nothing(fake_mail, mailbox, owner):
    fake_mail.refuse_smtp_login("535 5.7.8 Username and Password not accepted")
    with pytest.raises(OperationError) as refused:
        connect(fake_mail, as_person(owner, "hub_owner"))
    assert refused.value.message == "The server does not take the password: 5.7.8 Username and Password not accepted"
    assert Account.objects.count() == 0


def test_a_server_that_does_not_answer(fake_mail, mailbox, owner):
    with translation.override("es"), pytest.raises(OperationError) as unreachable:
        connect(fake_mail, as_person(owner, "hub_owner", language="es"), imap_port=closed_port())
    assert (unreachable.value.code, unreachable.value.status) == ("email_inbox.server_unreachable", 503)
    assert unreachable.value.message == "El servidor no contesta. Revisa el servidor y el puerto."
    assert Account.objects.count() == 0


NOT_PUBLIC = "That server cannot be used: it is not a public internet address."
NOT_PUBLIC_ES = "Ese servidor no se puede usar: no es una dirección pública de internet."


def test_a_server_inside_is_refused_on_its_fields_and_never_connected_to(fake_mail, mailbox, owner, settings):
    settings.EMAIL_INBOX_TRUSTED_ADDRESSES = []
    with translation.override("es"), pytest.raises(OperationError) as refused:
        connect(fake_mail, as_person(owner, "hub_owner", language="es"))
    assert (refused.value.code, refused.value.status) == ("email_inbox.server_not_allowed", 422)
    assert refused.value.message == NOT_PUBLIC_ES
    assert refused.value.fields == {"imap_host": NOT_PUBLIC_ES, "smtp_host": NOT_PUBLIC_ES}
    assert (Account.objects.count(), fake_mail.commands, fake_mail.received) == (0, [], [])


def test_an_outgoing_server_inside_is_refused_on_its_own_field(fake_mail, mailbox, owner):
    with pytest.raises(OperationError) as refused:
        connect(fake_mail, as_person(owner, "hub_owner"), smtp_host="169.254.169.254")
    assert (refused.value.code, refused.value.fields) == ("email_inbox.server_not_allowed", {"smtp_host": NOT_PUBLIC})
    assert (Account.objects.count(), fake_mail.received) == (0, [])


@respx.mock
def test_without_the_server_it_is_found_as_thunderbird_finds_it(fake_mail, mailbox, owner, public_names):
    fields = fake_mail.account_fields(ADDRESS)
    requested("https://autoconfig.salon.example/").respond(
        200,
        text=(
            '<clientConfig version="1.1"><emailProvider id="salon.example">'
            f'<incomingServer type="imap"><hostname>{fields["imap_host"]}</hostname><port>{fields["imap_port"]}</port>'
            "<socketType>SSL</socketType><username>%EMAILADDRESS%</username></incomingServer>"
            f'<outgoingServer type="smtp"><hostname>{fields["smtp_host"]}</hostname><port>{fields["smtp_port"]}</port>'
            "<socketType>SSL</socketType><username>%EMAILADDRESS%</username></outgoingServer>"
            "</emailProvider></clientConfig>"
        ),
    )
    run("email_inbox.account.connect", {"address": ADDRESS, "password": PASSWORD}, as_person(owner, "hub_owner"))
    account = Account.objects.get()
    assert (account.imap_port, account.smtp_port, account.imap_username) == (
        fields["imap_port"], fields["smtp_port"], ADDRESS
    )


@respx.mock
def test_nothing_found_asks_for_the_server(fake_mail, owner, public_names):
    respx.get(url__startswith="https://").mock(side_effect=httpx.ConnectError("no such host"))
    with pytest.raises(OperationError) as missing:
        run("email_inbox.account.connect", {"address": ADDRESS, "password": PASSWORD}, as_person(owner, "hub_owner"))
    assert (missing.value.code, missing.value.status) == ("email_inbox.server_not_found", 422)
    assert missing.value.message == "The server's settings were not found: write them by hand."


def test_a_server_half_written_names_what_is_missing(fake_mail, owner):
    payload = {"address": ADDRESS, "password": PASSWORD, "imap_host": "imap.salon.example"}
    with pytest.raises(OperationError) as missing:
        run("email_inbox.account.connect", payload, as_person(owner, "hub_owner"))
    assert missing.value.status == 422
    assert {"imap_port", "smtp_host", "smtp_port"} <= set(missing.value.fields)
    assert fake_mail.commands == []


def test_an_address_already_connected_whatever_its_case(fake_mail, mailbox, owner):
    connect(fake_mail, as_person(owner, "hub_owner"))
    with translation.override("es"), pytest.raises(OperationError) as twice:
        connect(fake_mail, as_person(owner, "hub_owner", language="es"), address="Citas@Salon.example")
    assert (twice.value.code, twice.value.status) == ("email_inbox.account_exists", 409)
    assert twice.value.fields == {"address": str(twice.value)}
    assert twice.value.message == "Esta cuenta ya está conectada."
    assert Account.objects.count() == 1


@pytest.mark.parametrize(
    ("address", "changes"),
    [("ana@outlook.com", {}), (ADDRESS, {"imap_host": "outlook.office365.com"})],
)
def test_microsoft_is_refused_before_trying(fake_mail, owner, address, changes):
    with pytest.raises(OperationError) as refused:
        connect(fake_mail, as_person(owner, "hub_owner"), address=address, **changes)
    assert (refused.value.code, refused.value.status) == ("email_inbox.microsoft_unsupported", 422)
    assert refused.value.message == "Microsoft 365 and Outlook.com accounts cannot be connected yet."
    assert fake_mail.commands == []


def test_gmail_is_known_by_its_address(fake_mail, owner):
    fake_mail.add_user("salon@gmail.com", PASSWORD)
    connect(fake_mail, as_person(owner, "hub_owner"), address="salon@gmail.com")
    assert Account.objects.get().is_gmail is True


def test_a_demo_connects_no_account(fake_mail, mailbox, owner):
    Hub.objects.filter(slug=A.key).update(is_demo=True)
    with pytest.raises(OperationError) as refused:
        connect(fake_mail, as_person(owner, "hub_owner"))
    assert (refused.value.code, refused.value.status) == ("email_inbox.demo", 409)
    assert (Account.objects.count(), fake_mail.commands) == (0, [])


def test_without_the_key_nothing_is_tried_nor_kept(fake_mail, mailbox, owner, settings):
    settings.FLOW_SECRETS_KEY = ""
    with pytest.raises(OperationError) as refused:
        connect(fake_mail, as_person(owner, "hub_owner"))
    assert refused.value.code == "email_inbox.credentials_unavailable"
    assert (Account.objects.count(), fake_mail.commands) == (0, [])


def test_an_api_key_connects_in_the_name_of_whoever_made_it(fake_mail, mailbox, owner):
    key = KeyCaller(key_id="k1", name="Integración", prefix="erpk_live_ab", owner=owner.username)
    connect(fake_mail, ctx_for("hub_owner", actor=key))
    account = Account.objects.get()
    assert account.connected_by == owner.person
    assert list(AccountAccess.objects.values_list("person__username", flat=True)) == [owner.username]


def test_only_who_configures_connects(fake_mail, mailbox, make_user):
    with pytest.raises(PermissionDenied):
        connect(fake_mail, as_person(make_user("luis"), "hub_manager"))


# Finding the servers before connecting


def config(imap_host: str, smtp_host: str, imap_port: int = 993, smtp_port: int = 465, login: str = "") -> str:
    """A configuration in Thunderbird's format: both servers over SSL/TLS, the address as their user, and ``login``
    the only way they take (none said: the password)."""
    auth = f"<authentication>{login}</authentication>" if login else ""
    return (
        '<clientConfig version="1.1"><emailProvider id="provider.example">'
        f'<incomingServer type="imap"><hostname>{imap_host}</hostname><port>{imap_port}</port>'
        f"<socketType>SSL</socketType><username>%EMAILADDRESS%</username>{auth}</incomingServer>"
        f'<outgoingServer type="smtp"><hostname>{smtp_host}</hostname><port>{smtp_port}</port>'
        f"<socketType>SSL</socketType><username>%EMAILADDRESS%</username>{auth}</outgoingServer>"
        "</emailProvider></clientConfig>"
    )


#: What Mozilla's database gives for Microsoft's providers (``outlook.com``, ``mx.microsoft``): its servers, OAuth only.
MICROSOFT_CONFIG = config("outlook.office365.com", "smtp.office365.com", login="OAuth2")


def nowhere_else() -> None:
    """Every other place asked answers 404 (after the routes a test sets, which respx matches first)."""
    respx.get(url__startswith=f"https://{PUBLIC}/").respond(404)


@respx.mock
def test_discover_finds_the_servers_and_keeps_nothing(owner, public_names):
    requested("https://autoconfig.gmail.com/").respond(404)
    requested("https://gmail.com/").respond(404)
    requested("https://autoconfig.thunderbird.net/v1.1/gmail.com").respond(200, text=config("imap.gmail.com", "smtp.gmail.com"))
    out = run("email_inbox.account.discover", {"address": "salon@gmail.com"}, as_person(owner, "hub_owner"))
    assert (out.found, out.is_gmail, out.imap_host, out.smtp_port, out.smtp_username) == (
        True, True, "imap.gmail.com", 465, "salon@gmail.com"
    )
    assert Account.objects.count() == 0


@respx.mock
def test_discover_without_a_configuration_asks_for_the_server(owner, public_names):
    respx.get(url__startswith="https://").respond(404)
    out = run("email_inbox.account.discover", {"address": ADDRESS}, as_person(owner, "hub_owner"))
    assert (out.found, out.is_gmail, out.imap_host) == (False, False, None)


@respx.mock
def test_discover_refuses_microsoft_by_its_domain_without_asking_anyone(owner):
    asked = respx.get(url__startswith="https://")
    with pytest.raises(OperationError) as refused:
        run("email_inbox.account.discover", {"address": "ana@hotmail.com"}, as_person(owner, "hub_owner"))
    assert refused.value.code == "email_inbox.microsoft_unsupported"
    assert not asked.called


@respx.mock
def test_discover_refuses_microsoft_by_the_servers_found(owner, public_names):
    requested("https://autoconfig.salon.example/").respond(
        200,
        text=(
            '<clientConfig version="1.1"><emailProvider id="salon.example">'
            '<incomingServer type="imap"><hostname>outlook.office365.com</hostname><port>993</port>'
            "<socketType>SSL</socketType><username>%EMAILADDRESS%</username></incomingServer>"
            '<outgoingServer type="smtp"><hostname>smtp.office365.com</hostname><port>587</port>'
            "<socketType>STARTTLS</socketType><username>%EMAILADDRESS%</username></outgoingServer>"
            "</emailProvider></clientConfig>"
        ),
    )
    with pytest.raises(OperationError) as refused:
        run("email_inbox.account.discover", {"address": ADDRESS}, as_person(owner, "hub_owner"))
    assert refused.value.code == "email_inbox.microsoft_unsupported"


@respx.mock
def test_discover_finds_a_domain_of_its_own_by_the_provider_of_its_mx(owner, public_names, mail_dns):
    requested("https://autoconfig.thunderbird.net/v1.1/ovh.net").respond(200, text=config("ssl0.ovh.net", "ssl0.ovh.net"))
    nowhere_else()
    mail_dns.mx["salon.example"] = ["1 mx1.mail.ovh.net.", "5 mx2.mail.ovh.net."]
    out = run("email_inbox.account.discover", {"address": ADDRESS}, as_person(owner, "hub_owner"))
    assert (out.found, out.is_gmail, out.imap_host, out.smtp_host, out.imap_username) == (
        True, False, "ssl0.ovh.net", "ssl0.ovh.net", ADDRESS
    )


@respx.mock
def test_discover_says_a_domain_of_its_own_at_google_takes_an_app_password(owner, public_names, mail_dns):
    requested("https://autoconfig.thunderbird.net/v1.1/google.com").respond(
        200, text=config("imap.gmail.com", "smtp.gmail.com")
    )
    nowhere_else()
    mail_dns.mx["salon.example"] = ["1 smtp.google.com."]
    out = run("email_inbox.account.discover", {"address": ADDRESS}, as_person(owner, "hub_owner"))
    assert (out.found, out.is_gmail, out.imap_host, out.imap_username) == (True, True, "imap.gmail.com", ADDRESS)


@respx.mock
def test_discover_finds_the_usual_names_last(owner, public_names, mail_dns):
    respx.get(url__startswith="https://").respond(404)
    mail_dns.answering |= {("mail.salon.example", 993), ("mail.salon.example", 465)}
    out = run("email_inbox.account.discover", {"address": ADDRESS}, as_person(owner, "hub_owner"))
    assert (out.found, out.imap_host, out.imap_port, out.smtp_host, out.smtp_port) == (
        True, "mail.salon.example", 993, "mail.salon.example", 465
    )


@respx.mock
@pytest.mark.parametrize(
    ("mx", "provider"),
    [
        ("0 salon-example.mail.protection.outlook.com.", "outlook.com"),
        ("0 salon-example.l-v1.mx.microsoft.", "mx.microsoft"),
        ("5 hotmail-com.olc.protection.outlook.com.", "outlook.com"),
    ],
)
def test_discover_refuses_microsoft_by_the_provider_of_its_mx(owner, public_names, mail_dns, mx, provider):
    requested(f"https://autoconfig.thunderbird.net/v1.1/{provider}").respond(200, text=MICROSOFT_CONFIG)
    nowhere_else()
    mail_dns.mx["salon.example"] = [mx]
    with pytest.raises(OperationError) as refused:
        run("email_inbox.account.discover", {"address": ADDRESS}, as_person(owner, "hub_owner"))
    assert refused.value.code == "email_inbox.microsoft_unsupported"
    assert mail_dns.tried == []


@respx.mock
def test_connecting_microsoft_365_found_by_the_mx_is_refused_before_trying(owner, public_names, mail_dns, opened):
    requested("https://autoconfig.thunderbird.net/v1.1/mx.microsoft").respond(200, text=MICROSOFT_CONFIG)
    nowhere_else()
    mail_dns.mx["salon.example"] = ["0 salon-example.l-v1.mx.microsoft."]
    with pytest.raises(OperationError) as refused:
        run("email_inbox.account.connect", {"address": ADDRESS, "password": PASSWORD}, as_person(owner, "hub_owner"))
    assert (refused.value.code, refused.value.fields) == (
        "email_inbox.microsoft_unsupported",
        {"address": "Microsoft 365 and Outlook.com accounts cannot be connected yet."},
    )
    assert (Account.objects.count(), opened) == (0, [])


@respx.mock
def test_connecting_a_domain_of_its_own_finds_its_servers_by_the_mx(fake_mail, mailbox, owner, public_names, mail_dns):
    fields = fake_mail.account_fields(ADDRESS)
    requested("https://autoconfig.thunderbird.net/v1.1/ovh.net").respond(
        200, text=config(fields["imap_host"], fields["smtp_host"], fields["imap_port"], fields["smtp_port"])
    )
    nowhere_else()
    mail_dns.mx["salon.example"] = ["1 mx1.mail.ovh.net."]
    run("email_inbox.account.connect", {"address": ADDRESS, "password": PASSWORD}, as_person(owner, "hub_owner"))
    account = Account.objects.get()
    assert (account.imap_port, account.smtp_port, account.is_gmail) == (fields["imap_port"], fields["smtp_port"], False)


# Correcting (F03)


def update(fake_mail, ctx, account, password=PASSWORD, **changes):
    payload = {"account_id": str(account.pk), "password": password, **fake_mail.account_fields(ADDRESS), **changes}
    return run("email_inbox.account.update", payload, ctx)


def test_correcting_the_password_tries_it_and_reads_again_at_once(fake_mail, mailbox, owner):
    account = make_account(
        ADDRESS,
        status=Account.Status.PASSWORD_REJECTED,
        status_message="Invalid credentials",
        sync_due_at=None,
        synced_at=timezone.now(),
    )
    mailbox.password = "new-password"
    update(fake_mail, as_person(owner, "hub_owner"), account, password="new-password")
    account.refresh_from_db()
    assert (account.status, account.status_message) == ("connected", "")
    assert account.sync_due_at is not None and account.sync_due_at <= timezone.now()
    assert credentials.unseal(account.password_token) == "new-password"
    assert recorded(events.ACCOUNT_UPDATED) == [{"id": str(account.pk)}]


def test_correcting_an_account_never_read_still_reads_its_last_30_days(fake_mail, mailbox, owner):
    account = make_account(ADDRESS, status=Account.Status.PASSWORD_REJECTED, synced_at=None)
    update(fake_mail, as_person(owner, "hub_owner"), account)
    account.refresh_from_db()
    assert account.status == "importing"


def test_correcting_the_server(fake_mail, mailbox, owner):
    account = make_account(ADDRESS, status=Account.Status.UNREACHABLE, synced_at=timezone.now())
    update(fake_mail, as_person(owner, "hub_owner"), account, **fake_mail.account_fields(ADDRESS, "starttls"))
    account.refresh_from_db()
    assert (account.imap_port, account.imap_security, account.status) == (
        fake_mail.imap_starttls.port, "starttls", "connected"
    )


def test_a_refused_correction_leaves_the_account_as_it_was(fake_mail, mailbox, owner):
    account = make_account(ADDRESS, status=Account.Status.PASSWORD_REJECTED, password_token=credentials.seal("old"))
    with pytest.raises(OperationError) as refused:
        update(fake_mail, as_person(owner, "hub_owner"), account, password="wrong")
    account.refresh_from_db()
    assert refused.value.code == "email_inbox.password_rejected"
    assert (account.status, credentials.unseal(account.password_token)) == ("password_rejected", "old")
    assert recorded(events.ACCOUNT_UPDATED) == []


def test_a_correction_to_a_server_inside_is_refused_and_leaves_the_account_as_it_was(fake_mail, mailbox, owner):
    account = make_account(ADDRESS, status=Account.Status.UNREACHABLE)
    with pytest.raises(OperationError) as refused:
        update(fake_mail, as_person(owner, "hub_owner"), account, imap_host="10.0.0.5")
    account.refresh_from_db()
    assert (refused.value.code, refused.value.fields) == ("email_inbox.server_not_allowed", {"imap_host": NOT_PUBLIC})
    assert (account.imap_host, account.status) == ("imap.salon.example", "unreachable")
    assert (recorded(events.ACCOUNT_UPDATED), fake_mail.commands) == ([], [])


def test_correcting_an_account_that_is_gone(fake_mail, mailbox, owner):
    account = make_account(ADDRESS)
    account_id = account.pk
    account.delete()
    with pytest.raises(NotFound):
        update(fake_mail, as_person(owner, "hub_owner"), Account(pk=account_id))


# Who sees it (F02)


def access_of(account) -> set[str]:
    return set(AccountAccess.objects.filter(account=account).values_list("person__username", flat=True))


def test_choosing_who_sees_an_account(fake_mail, mailbox, owner, make_user):
    connect(fake_mail, as_person(owner, "hub_owner"))
    account = Account.objects.get()
    luis = make_user("luis").person
    out = run(
        "email_inbox.account.set_access",
        {"account_id": str(account.pk), "people": [str(account.connected_by_id), str(luis.pk)]},
        as_person(owner, "hub_owner"),
    )
    assert access_of(account) == {owner.username, "luis"}
    assert {person.id for person in out.people} == {account.connected_by_id, luis.pk}
    assert recorded(events.ACCOUNT_ACCESS_CHANGED) == [{"id": str(account.pk)}]


def test_whoever_is_left_out_stops_seeing_it(owner, make_user):
    luis = make_user("luis").person
    account = make_account(ADDRESS, people=(owner.person, luis), connected_by=owner.person)
    run("email_inbox.account.set_access", {"account_id": str(account.pk), "people": [str(owner.person.pk)]})
    assert access_of(account) == {owner.username}


def test_whoever_connected_it_stays(owner, make_user):
    account = make_account(ADDRESS, people=(owner.person,), connected_by=owner.person)
    luis = make_user("luis").person
    with pytest.raises(OperationError) as refused:
        run("email_inbox.account.set_access", {"account_id": str(account.pk), "people": [str(luis.pk)]})
    assert (refused.value.code, refused.value.status) == ("email_inbox.connector_stays", 409)
    assert access_of(account) == {owner.username}


def test_only_people_of_the_business(owner):
    account = make_account(ADDRESS, people=(owner.person,), connected_by=owner.person)
    stranger = HubUser.objects.create(username="saas:999", name="Nadie")
    with pytest.raises(OperationError) as refused:
        run(
            "email_inbox.account.set_access",
            {"account_id": str(account.pk), "people": [str(owner.person.pk), str(stranger.pk)]},
        )
    assert (refused.value.code, refused.value.status) == ("email_inbox.not_in_team", 422)
    assert recorded(events.ACCOUNT_ACCESS_CHANGED) == []


def test_the_same_list_again_changes_nothing(owner):
    account = make_account(ADDRESS, people=(owner.person,), connected_by=owner.person)
    run("email_inbox.account.set_access", {"account_id": str(account.pk), "people": [str(owner.person.pk)]})
    assert recorded(events.ACCOUNT_ACCESS_CHANGED) == []


# Disconnecting (F04)


def test_disconnecting_removes_the_account_and_its_copy_in_the_hub(owner):
    account = make_account(ADDRESS, people=(owner.person,), connected_by=owner.person)
    make_conversation(account)
    out = run("email_inbox.account.disconnect", {"account_id": str(account.pk)}, as_person(owner, "hub_owner"))
    assert out.id == account.pk
    assert (Account.objects.count(), AccountAccess.objects.count(), Conversation.objects.count()) == (0, 0, 0)
    assert recorded(events.ACCOUNT_DISCONNECTED) == [{"id": str(account.pk)}]


def test_disconnecting_an_account_that_is_gone(owner):
    with pytest.raises(NotFound):
        run(
            "email_inbox.account.disconnect",
            {"account_id": "01890000-0000-7000-8000-000000000000"},
            as_person(owner, "hub_owner"),
        )


# The chat's account


def test_the_chat_uses_one_account_at_a_time():
    first, second = make_account(ADDRESS), make_account("info@salon.example")
    run("email_inbox.account.set_chat", {"account_id": str(first.pk)})
    out = run("email_inbox.account.set_chat", {"account_id": str(second.pk)})
    assert out.account_id == second.pk
    assert list(Account.objects.filter(is_chat=True)) == [second]
    run("email_inbox.account.set_chat", {"account_id": None})
    assert not Account.objects.filter(is_chat=True).exists()
    assert recorded(events.ACCOUNT_UPDATED) == [
        {"id": str(first.pk)},
        {"id": str(first.pk)},
        {"id": str(second.pk)},
        {"id": str(second.pk)},
    ]


def test_the_chat_marks_no_account_that_is_gone():
    with pytest.raises(NotFound):
        run("email_inbox.account.set_chat", {"account_id": "01890000-0000-7000-8000-000000000000"})
