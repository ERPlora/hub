"""Signing in with Microsoft and signing in again, against the fake Microsoft."""

import datetime as dt
import json
import logging
from dataclasses import replace
from urllib.parse import parse_qs, urlsplit

import httpx
import pytest
from django.contrib.sessions.backends.signed_cookies import SessionStore
from django.core import signing
from django.db import connections
from django.test import RequestFactory
from django.test.utils import CaptureQueriesContext
from django.utils import timezone, translation
from live.errors import NotFound, OperationError, PermissionDenied
from live.models import OutboxEvent
from live.operations import current_alias

from apps.email_inbox import credentials, discovery, events, graph, microsoft
from apps.email_inbox.models import Account, AccountAccess
from apps.email_inbox.services import microsoft as signing_in
from apps.email_inbox.tests.conftest import (
    HOST,
    HUB_DB_COMMITTED,
    as_person,
    events as recorded,
    make_account,
    make_microsoft_account,
    run,
)
from apps.email_inbox.tests.fake_mail import fake_mail, fake_mail_certificate
from apps.email_inbox.tests.fake_microsoft import AUTHORITY, fake_microsoft
from base import microsoft_return
from base.api_keys import KeyCaller
from base.models import Hub
from base.tenancy.tests.business import A, B

#: The fixtures this module takes from the fake Microsoft and the fake mail servers.
__all__ = ["fake_mail", "fake_mail_certificate", "fake_microsoft"]

# The sign-in reads the business apart (base.outbound.apart), on a connection of its own: it sees what was committed.
pytestmark = HUB_DB_COMMITTED

ADDRESS = "citas@salon.example"
PERSON = "ana@salon.example"


def browser(user, role: str = "hub_owner", language: str = "en"):
    """The context of ``user`` signed in at business A in a browser, with a session of its own."""
    request = RequestFactory().post("/api/email_inbox/accounts/microsoft/sign-in", HTTP_HOST=HOST)
    request.session = SessionStore()
    return replace(as_person(user, role, language=language), request=request)


def sign_in(ctx, **payload) -> str:
    return run("email_inbox.account.microsoft_sign_in", payload or {"address": ADDRESS}, ctx).url


def come_back(ctx, returned: dict):
    return run("email_inbox.account.microsoft_connect", returned, ctx)


def asked(url: str) -> dict[str, str]:
    return {key: values[0] for key, values in parse_qs(urlsplit(url).query).items()}


def refusal(call) -> OperationError:
    with pytest.raises(OperationError) as refused:
        call()
    return refused.value


# Starting the sign-in


def test_signing_in_gives_microsofts_page_and_keeps_the_attempt_in_this_browser(fake_microsoft, owner):
    ctx = browser(owner)

    out = run("email_inbox.account.microsoft_sign_in", {"address": ADDRESS}, ctx)

    url = out.url
    query = asked(url)
    assert url.startswith(f"{AUTHORITY}/oauth2/v2.0/authorize?")
    assert asked(out.admin_consent_url)["redirect_uri"] == "http://hubs.localhost/auth/microsoft/callback"
    assert query["redirect_uri"] == "http://hubs.localhost/auth/microsoft/callback"
    assert "https://graph.microsoft.com/Mail.Send.Shared" in query["scope"].split()
    state = microsoft_return.read_state(query["state"])
    assert state["hub"] == A.key
    [(nonce, attempt)] = ctx.request.session[signing_in.ATTEMPTS].items()
    assert nonce == state["nonce"]
    assert (attempt["address"], attempt["account_id"]) == (ADDRESS, None)
    assert attempt["flow"]["code_verifier"] not in url
    assert Account.objects.count() == 0


def test_a_browser_keeps_its_attempts_ten_minutes(fake_microsoft, owner, monkeypatch):
    ctx = browser(owner)
    started = signing_in.time.time()
    monkeypatch.setattr(signing_in.time, "time", lambda: started - 601)
    sign_in(ctx)
    monkeypatch.setattr(signing_in.time, "time", lambda: started - 590)
    sign_in(ctx, address="info@salon.example")
    monkeypatch.setattr(signing_in.time, "time", lambda: started)

    sign_in(ctx, address="pedidos@salon.example")

    kept = ctx.request.session[signing_in.ATTEMPTS].values()
    assert sorted(attempt["address"] for attempt in kept) == ["info@salon.example", "pedidos@salon.example"]


def test_a_personal_account_of_any_country_signs_in_for_its_own_address_without_shared_mailboxes(
    fake_microsoft, owner, mail_dns
):
    mail_dns.mx["hotmail.es"] = ["10 eur.olc.protection.outlook.com."]

    query = asked(sign_in(browser(owner), address="ana@hotmail.es"))

    assert query["login_hint"] == "ana@hotmail.es"
    assert "https://graph.microsoft.com/Mail.Send.Shared" not in query["scope"].split()


def test_a_work_account_signs_in_for_the_address_written_with_its_shared_mailboxes(fake_microsoft, owner, mail_dns):
    mail_dns.mx["salon.example"] = ["0 salon-example.mail.protection.outlook.com."]

    query = asked(sign_in(browser(owner), address=ADDRESS))

    assert query["login_hint"] == ADDRESS
    assert "https://graph.microsoft.com/Mail.Send.Shared" in query["scope"].split()


def test_only_a_browser_signs_in(fake_microsoft, owner):
    key = KeyCaller(key_id="k1", name="Agenda", prefix="erpk_live_ab", owner=owner.username)

    without_session = refusal(lambda: sign_in(as_person(owner, "hub_owner")))
    with_a_key = refusal(lambda: sign_in(replace(browser(owner), actor=key)))

    assert without_session.code == with_a_key.code == "email_inbox.microsoft_browser_only"
    assert fake_microsoft.discoveries == 0


def test_only_who_configures_signs_in(fake_microsoft, make_user):
    with pytest.raises(PermissionDenied):
        sign_in(browser(make_user("luis"), "hub_employee"))


def test_a_demo_signs_in_nowhere(fake_microsoft, owner):
    Hub.objects.filter(slug=A.key).update(is_demo=True)

    refused = refusal(lambda: sign_in(browser(owner)))

    assert (refused.code, fake_microsoft.discoveries) == ("email_inbox.demo", 0)


def test_a_hub_without_microsofts_application_says_microsoft_cannot_be_connected_yet(fake_microsoft, owner, settings):
    settings.MICROSOFT_CLIENT_ID = ""

    refused = refusal(lambda: sign_in(browser(owner)))

    assert refused.code == "email_inbox.microsoft_unsupported"
    assert refused.message == "Microsoft 365 and Outlook.com accounts cannot be connected yet."
    assert fake_microsoft.discoveries == 0


def test_an_address_already_connected_is_said_before_going_to_microsoft(fake_microsoft, owner):
    make_account(ADDRESS)

    refused = refusal(lambda: sign_in(browser(owner)))

    assert (refused.code, fake_microsoft.discoveries) == ("email_inbox.account_exists", 0)


def test_microsoft_silent_at_the_start_says_to_try_again(fake_microsoft, owner, monkeypatch):
    monkeypatch.setattr(microsoft, "HTTP_CACHE", {})
    fake_microsoft.answer_discovery(httpx.ConnectTimeout("timed out"))

    refused = refusal(lambda: sign_in(browser(owner)))

    assert (refused.code, refused.status) == ("email_inbox.microsoft_unreachable", 503)


# Coming back from Microsoft


def test_coming_back_keeps_the_account_with_its_grant_sealed_and_reads_it_now(fake_microsoft, owner):
    ctx = browser(owner)
    before = timezone.now()

    out = come_back(ctx, fake_microsoft.authorize(sign_in(ctx), ADDRESS))

    account = Account.objects.get()
    assert (out.id, out.address, out.status, out.reconnected) == (account.pk, ADDRESS, "importing", False)
    assert (account.transport, account.signed_in_as, account.password_token, account.imap_host) == (
        "graph", ADDRESS, "", ""
    )
    assert before <= account.sync_due_at <= timezone.now()
    assert microsoft.token(credentials.unseal(account.grant_token))[0].startswith("access-")
    assert account.connected_by.username == owner.username
    assert list(AccountAccess.objects.values_list("person__username", flat=True)) == [owner.username]
    assert recorded(events.ACCOUNT_CONNECTED) == [{"id": str(account.pk)}]
    assert ctx.request.session[signing_in.ATTEMPTS] == {}


def test_the_grant_shows_nowhere(fake_microsoft, owner, caplog):
    ctx = browser(owner)
    with caplog.at_level(logging.DEBUG):
        out = come_back(ctx, fake_microsoft.authorize(sign_in(ctx), ADDRESS))

    grant = json.loads(credentials.unseal(Account.objects.get().grant_token))
    secrets = [entry["secret"] for kind in ("RefreshToken", "AccessToken") for entry in grant[kind].values()]
    shown = [out.model_dump_json(), caplog.text, json.dumps(ctx.request.session[signing_in.ATTEMPTS])]
    shown += [json.dumps(event.payload) for event in OutboxEvent.objects.all()]
    assert secrets and not [secret for secret in secrets for text in shown if secret in text]


def test_nothing_of_the_business_is_read_while_microsoft_answers(fake_microsoft, owner, monkeypatch):
    ctx = browser(owner)
    url = sign_in(ctx)
    statements = CaptureQueriesContext(connections[current_alias()])
    seen: list[list[str]] = []
    redeem, probe = microsoft.redeem, graph.Mailbox.probe

    def redeemed(*args):
        seen.append([query["sql"] for query in statements.captured_queries])
        return redeem(*args)

    def probed(mailbox):
        seen.append([query["sql"] for query in statements.captured_queries])
        return probe(mailbox)

    monkeypatch.setattr(microsoft, "redeem", redeemed)
    monkeypatch.setattr(graph.Mailbox, "probe", probed)
    with statements:
        come_back(ctx, fake_microsoft.authorize(url, ADDRESS))

    # Only the transaction's opening: nothing of the business is read nor written while Microsoft answers.
    assert seen == [["BEGIN"], ["BEGIN"]]
    assert len(statements.captured_queries) > 1


def test_a_sign_in_comes_back_once(fake_microsoft, owner):
    ctx = browser(owner)
    returned = fake_microsoft.authorize(sign_in(ctx), ADDRESS)
    come_back(ctx, returned)

    refused = refusal(lambda: come_back(ctx, returned))

    assert (refused.code, refused.message) == ("email_inbox.microsoft_expired", "The sign-in expired. Try again.")
    assert Account.objects.count() == 1


@pytest.mark.parametrize(
    "where",
    ["another business", "another attempt", "another browser", "a forged state", "an old state"],
)
def test_a_sign_in_this_browser_did_not_start_in_this_business_connects_nothing(
    fake_microsoft, owner, monkeypatch, where
):
    ctx = browser(owner)
    returned = fake_microsoft.authorize(sign_in(ctx), ADDRESS)
    nonce = microsoft_return.read_state(returned["state"])["nonce"]
    states = {
        "another business": signing.dumps({"hub": B.key, "nonce": nonce}, salt=microsoft_return.STATE_SALT),
        "another attempt": microsoft_return.sign_state(A.key)[0],
        "another browser": returned["state"],
        "a forged state": returned["state"][:-3] + "abc",
    }
    if where == "another browser":
        ctx = browser(owner)
    if where == "an old state":
        monkeypatch.setattr(microsoft_return, "STATE_MAX_AGE", -1)
    redeemed = len(fake_microsoft.requests)

    refused = refusal(lambda: come_back(ctx, {**returned, "state": states.get(where, returned["state"])}))

    assert refused.code == "email_inbox.microsoft_expired"
    assert (Account.objects.count(), len(fake_microsoft.requests)) == (0, redeemed)


@pytest.mark.parametrize(
    ("error", "description", "code", "message"),
    [
        (
            "access_denied",
            "AADSTS65004: User declined to consent to access the app.",
            "email_inbox.microsoft_denied",
            "No se ha dado permiso a ERPlora en Microsoft.",
        ),
        (
            "consent_required",
            "AADSTS65001: The user or administrator has not consented to use the application.",
            "email_inbox.microsoft_admin_approval",
            "Tu organización pide que un administrador de su Microsoft 365 apruebe ERPlora. Envíale el enlace de "
            "aprobación y, cuando lo apruebe, vuelve a iniciar sesión con Microsoft.",
        ),
    ],
)
def test_a_refusal_on_microsofts_page_says_why_and_connects_nothing(fake_microsoft, owner, error, description, code, message):
    ctx = browser(owner, language="es")
    state = asked(sign_in(ctx))["state"]

    with translation.override("es"):
        refused = refusal(lambda: come_back(ctx, {"state": state, "error": error, "error_description": description}))

    assert (refused.code, refused.message) == (code, message)
    assert Account.objects.count() == 0


def test_a_personal_account_signed_in_as_another_connects_nothing(fake_microsoft, owner):
    ctx = browser(owner)
    url = sign_in(ctx, address="ana@outlook.com")

    refused = refusal(lambda: come_back(ctx, fake_microsoft.authorize(url, "pepe@outlook.com", personal=True)))

    assert refused.code == "email_inbox.microsoft_other_account"
    assert refused.message == "You signed in with another Microsoft account. Sign in with ana@outlook.com on Microsoft's page."
    assert Account.objects.count() == 0


def test_a_shared_mailbox_is_read_by_whoever_has_access_to_it(fake_microsoft, owner):
    fake_microsoft.mailbox(ADDRESS)
    ctx = browser(owner)

    come_back(ctx, fake_microsoft.authorize(sign_in(ctx), PERSON, access=(ADDRESS,)))

    account = Account.objects.get()
    assert (account.address, account.signed_in_as) == (ADDRESS, PERSON)


def test_a_shared_mailbox_without_access_says_what_to_ask_for(fake_microsoft, owner):
    fake_microsoft.mailbox(ADDRESS)
    ctx = browser(owner)

    refused = refusal(lambda: come_back(ctx, fake_microsoft.authorize(sign_in(ctx), PERSON)))

    assert refused.code == "email_inbox.microsoft_no_access"
    assert refused.message == (
        "You signed in to Microsoft as ana@salon.example, which cannot open citas@salon.example. Sign in with that "
        "mailbox's account, or with one that has full access to it and permission to send as it."
    )
    assert Account.objects.count() == 0


def test_an_account_of_another_organization_is_told_to_sign_in_with_one_that_can_open_the_mailbox(fake_microsoft, owner):
    fake_microsoft.mailbox(ADDRESS)
    # Graph refuses a mailbox of another organization with a bare 401, also once the access token is renewed.
    for _ in range(2):
        fake_microsoft.answer_graph("mailFolders/inbox", httpx.Response(401))
    ctx = browser(owner, language="es")
    returned = fake_microsoft.authorize(sign_in(ctx), "pepe@otra.example")

    with translation.override("es"):
        refused = refusal(lambda: come_back(ctx, returned))

    assert refused.code == "email_inbox.microsoft_no_access"
    assert refused.message == (
        "Has entrado en Microsoft con pepe@otra.example, que no puede abrir citas@salon.example. Entra con la cuenta "
        "de ese buzón o con una que tenga acceso total a él y permiso para enviar como él."
    )
    assert Account.objects.count() == 0


def test_a_mailbox_without_microsofts_email_says_what_microsoft_says(fake_microsoft, owner):
    ctx = browser(owner)

    refused = refusal(lambda: come_back(ctx, fake_microsoft.authorize(sign_in(ctx), PERSON)))

    assert refused.code == "email_inbox.microsoft_refused"
    assert refused.message == "Microsoft refuses: The mailbox is either inactive, soft-deleted, or is hosted on-premise."


def test_erploras_application_refused_says_the_hub_cannot_reach_microsoft_and_logs_why(
    fake_microsoft, owner, settings, caplog
):
    ctx = browser(owner)
    returned = fake_microsoft.authorize(sign_in(ctx), ADDRESS)
    settings.MICROSOFT_CLIENT_SECRET = "an-expired-secret"

    with caplog.at_level(logging.ERROR):
        refused = refusal(lambda: come_back(ctx, returned))

    assert (refused.code, refused.status) == ("email_inbox.microsoft_unavailable", 503)
    assert refused.message == "This Hub cannot reach Microsoft mailboxes right now."
    assert "AADSTS7000215" in caplog.text


def test_microsoft_silent_at_the_return_says_to_try_again(fake_microsoft, owner):
    ctx = browser(owner)
    returned = fake_microsoft.authorize(sign_in(ctx), ADDRESS)
    fake_microsoft.answer_code(httpx.ConnectTimeout("timed out"))

    refused = refusal(lambda: come_back(ctx, returned))

    assert (refused.code, refused.status) == ("email_inbox.microsoft_unreachable", 503)
    assert refused.message == "Microsoft does not answer. Try again in a few minutes."


def test_without_the_key_the_grant_is_not_kept(fake_microsoft, owner, settings):
    ctx = browser(owner)
    returned = fake_microsoft.authorize(sign_in(ctx), ADDRESS)
    settings.FLOW_SECRETS_KEY = ""

    refused = refusal(lambda: come_back(ctx, returned))

    assert refused.code == "email_inbox.credentials_unavailable"
    assert Account.objects.count() == 0


def test_an_address_connected_meanwhile_is_refused_at_the_return(fake_microsoft, owner):
    ctx = browser(owner)
    returned = fake_microsoft.authorize(sign_in(ctx), ADDRESS)
    make_account(ADDRESS)

    refused = refusal(lambda: come_back(ctx, returned))

    assert refused.code == "email_inbox.account_exists"
    assert Account.objects.count() == 1


# Signing in again (F03)


def test_signing_in_again_renews_the_grant_and_reads_what_came_meanwhile(fake_microsoft, owner):
    account = make_microsoft_account(
        fake_microsoft.grant(ADDRESS),
        status=Account.Status.PASSWORD_REJECTED,
        status_message="AADSTS50173: The provided grant has expired due to it being revoked.",
        synced_at=timezone.now() - dt.timedelta(days=1),
    )
    old_grant = account.grant_token
    ctx = browser(owner)
    url = sign_in(ctx, account_id=str(account.pk))

    out = come_back(ctx, fake_microsoft.authorize(url, ADDRESS))

    account.refresh_from_db()
    assert asked(url)["login_hint"] == ADDRESS
    assert (out.id, out.status, out.reconnected) == (account.pk, "connected", True)
    assert (account.status, account.status_message, account.unreachable_since) == ("connected", "", None)
    assert account.grant_token != old_grant
    assert account.sync_due_at <= timezone.now()
    assert recorded(events.ACCOUNT_UPDATED) == [{"id": str(account.pk)}]
    assert recorded(events.ACCOUNT_CONNECTED) == []


def test_an_account_never_read_reads_its_last_thirty_days_first_once_signed_in_again(fake_microsoft, owner):
    account = make_microsoft_account(fake_microsoft.grant(ADDRESS), status=Account.Status.PASSWORD_REJECTED)
    ctx = browser(owner)

    out = come_back(ctx, fake_microsoft.authorize(sign_in(ctx, account_id=str(account.pk)), ADDRESS))

    assert out.status == "importing"


def test_another_person_with_access_may_sign_in_again(fake_microsoft, owner):
    account = make_microsoft_account(fake_microsoft.grant(ADDRESS), status=Account.Status.PASSWORD_REJECTED)
    ctx = browser(owner)

    come_back(ctx, fake_microsoft.authorize(sign_in(ctx, account_id=str(account.pk)), PERSON, access=(ADDRESS,)))

    account.refresh_from_db()
    assert account.signed_in_as == PERSON


def test_only_a_microsoft_account_is_signed_in_again(fake_microsoft, owner):
    account = make_account(ADDRESS)

    with pytest.raises(NotFound):
        sign_in(browser(owner), account_id=str(account.pk))


def test_an_account_disconnected_meanwhile_is_not_signed_in_again(fake_microsoft, owner):
    account = make_microsoft_account(fake_microsoft.grant(ADDRESS), status=Account.Status.PASSWORD_REJECTED)
    ctx = browser(owner)
    returned = fake_microsoft.authorize(sign_in(ctx, account_id=str(account.pk)), ADDRESS)
    account.delete()

    with pytest.raises(NotFound):
        come_back(ctx, returned)


# Finding where an address's email is, and connecting with a password


def test_discover_offers_signing_in_to_an_outlook_com_address_without_looking_anything_up(fake_microsoft, owner):
    out = run("email_inbox.account.discover", {"address": "ana@hotmail.com"}, browser(owner))

    assert (out.found, out.is_gmail, out.microsoft) == (False, False, True)


@pytest.mark.parametrize("address", ["ana@hotmail.es", ADDRESS])
def test_discover_offers_signing_in_to_any_address_whose_servers_are_microsofts(
    fake_microsoft, owner, monkeypatch, address
):
    monkeypatch.setattr(discovery, "discover", lambda address: discovery.Lookup(None, ("outlook.office365.com",)))

    out = run("email_inbox.account.discover", {"address": address}, browser(owner))

    assert (out.found, out.microsoft) == (False, True)


def test_discover_of_an_address_elsewhere_offers_no_microsoft(fake_microsoft, owner, monkeypatch):
    monkeypatch.setattr(discovery, "discover", lambda address: discovery.Lookup(None, ("imap.salon.example",)))

    out = run("email_inbox.account.discover", {"address": ADDRESS}, browser(owner))

    assert (out.found, out.microsoft) == (False, False)


def test_a_password_connects_no_microsoft_account_once_signing_in_is_offered(fake_microsoft, owner):
    payload = {"address": "ana@outlook.com", "password": "x"}

    refused = refusal(lambda: run("email_inbox.account.connect", payload, browser(owner)))

    assert (refused.code, refused.status) == ("email_inbox.microsoft_sign_in_needed", 422)
    assert refused.fields == {"address": "Microsoft accounts are connected and corrected by signing in with Microsoft."}


def test_a_microsoft_account_is_not_corrected_with_a_password(fake_microsoft, fake_mail, owner):
    fake_mail.add_user(ADDRESS, "app-password")
    account = make_microsoft_account(fake_microsoft.grant(ADDRESS))
    payload = {"account_id": str(account.pk), "password": "app-password", **fake_mail.account_fields(ADDRESS)}

    refused = refusal(lambda: run("email_inbox.account.update", payload, browser(owner)))

    account.refresh_from_db()
    assert (refused.code, refused.status) == ("email_inbox.microsoft_sign_in_needed", 422)
    assert (account.transport, account.imap_host, account.password_token) == ("graph", "", "")
