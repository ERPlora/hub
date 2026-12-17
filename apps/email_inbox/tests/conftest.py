"""Fixtures of the email inbox tests: contexts per role, a fixed clock, people of the business and helpers that run the
app's (and Customers') real operations.

Every test with the database runs as production does: inside business A's own database (``hub_a``, entered by
``in_business_a``). Business B (``hub_b``) has its own database beside it; a test of B asks for ``hub_b`` and enters it.
"""

import datetime as dt
import ipaddress
import json
import socket
from urllib.parse import urlsplit

import dns.rdata
import dns.rdataclass
import dns.rdatatype
import dns.resolver
import pytest
import respx
from django.contrib.auth import get_user_model
from django.db import IntegrityError
from django.utils import timezone, translation
from live.context import OperationContext, Scope, system_context
from live.meta import all_live_app_configs, permissions_for_role
from live.models import OutboxEvent
from live.operations import atomic, get

from apps.email_inbox import credentials, discovery
from apps.email_inbox.models import Account, AccountAccess, Conversation, Message
from base.models import HubUser, Membership
from base.services.sessions import ensure_hub_user
from base.tenancy.tests.business import HOST, HUB_DB, HUB_DB_COMMITTED, A, B, in_business_a
from base.tenancy.tests.concurrency import hub_staff, plan_with_room

#: The marks, scopes and fixtures of the businesses' own databases that these tests take from here.
__all__ = ["B", "HOST", "HUB_DB", "HUB_DB_COMMITTED", "hub_staff", "in_business_a", "plan_with_room"]

#: The fixed «now» of the tests: Thursday 15 October 2026, 10:00 UTC (12:00 in Madrid).
NOW = dt.datetime(2026, 10, 15, 10, 0, tzinfo=dt.UTC)
#: The mailbox the tests that talk to the fake mail servers read and send from, and its password.
MAILBOX = "citas@salon.example"
MAILBOX_PASSWORD = "app-password"
#: The public address every name resolves to under ``public_names``, as a server on the internet would.
PUBLIC = "93.184.216.34"
#: A Fernet key for the tests (32 bytes, URL-safe base64): never one of a real environment.
TEST_CREDENTIALS_KEY = "kz0vB4yQ1tD7sJ8cR3mW6nX9pL2aF5hE0uG4iK7oZ1Y="


def ctx_for(role: str = "hub_admin", scope: Scope = A, actor="tester", language: str = "en") -> OperationContext:
    """The context a caller with ``role`` on ``scope`` gets (permissions from the apps' AppConfig). A string actor is
    no person: it reaches every account, as the platform does; ``as_person`` gives a person's context."""
    return OperationContext(
        scope=scope,
        actor=actor,
        permissions=permissions_for_role(all_live_app_configs(), role),
        language=language,
    )


def run(name: str, payload: dict | None = None, ctx: OperationContext | None = None):
    """Run the operation ``name`` with ``payload`` (validated by its input) as ``ctx`` (an admin of A)."""
    op = get(name)
    return op(ctx or ctx_for(), op.input.model_validate(payload or {}))


def system(name: str, payload: dict | None = None, scope: Scope = A):
    """Run ``name`` as the platform (the worker's tasks, the deliveries, the reactions)."""
    return run(name, payload, system_context(scope))


def events(name: str) -> list[dict]:
    return [event.payload for event in OutboxEvent.objects.filter(name=name).order_by("created_at", "id")]


def violates(constraint: str, create) -> bool:
    with pytest.raises(IntegrityError) as excinfo, atomic():
        create()
    return constraint in str(excinfo.value)


def make_account(address: str = "citas@salon.example", *, people: tuple[HubUser, ...] = (), **fields) -> Account:
    """An account as connecting leaves it (its password already sealed), with ``people`` given access."""
    values = {
        "imap_host": "imap.salon.example",
        "imap_port": 993,
        "imap_security": "ssl",
        "imap_username": address,
        "smtp_host": "smtp.salon.example",
        "smtp_port": 465,
        "smtp_security": "ssl",
        "smtp_username": address,
        "password_token": "sealed",
        "status": Account.Status.CONNECTED,
        **fields,
    }
    account = Account.objects.create(address=address, **values)
    for person in people:
        AccountAccess.objects.create(account=account, person=person)
    return account


def make_microsoft_account(
    grant: str, address: str = "citas@salon.example", *, people: tuple[HubUser, ...] = (), **fields
) -> Account:
    """An account of Microsoft as its sign-in leaves it: no servers, the grant ``grant`` sealed, signed in with the
    mailbox's own address unless ``signed_in_as`` says otherwise; ``people`` given access."""
    values = {"signed_in_as": address, "status": Account.Status.CONNECTED, "password_token": "", **fields}
    account = Account.objects.create(
        address=address, transport=Account.Transport.GRAPH, grant_token=credentials.seal(grant), **values
    )
    for person in people:
        AccountAccess.objects.create(account=account, person=person)
    return account


def make_conversation(account: Account, contact: str = "ana@cliente.example", **fields) -> Conversation:
    return Conversation.objects.create(account=account, contact_address=contact, **fields)


def make_message(conversation: Conversation, message_id: str = "m1@cliente.example", **fields) -> Message:
    return Message.objects.create(
        account=conversation.account,
        conversation=conversation,
        message_id=message_id,
        sent_at=fields.pop("sent_at", NOW),
        **fields,
    )


@pytest.fixture
def make_user(db):
    """A person of business A with ``role``: their control user, their membership and their ``HubUser``
    (``user.person``), as their first entry makes them."""

    def make(username: str = "luis", *, host: str | None = A.key, role: str = Membership.Role.EMPLOYEE, **fields):
        user = get_user_model().objects.create_user(username=username, password="pw", **fields)
        if host is not None:
            Membership.objects.create(user=user, host=host, role=role)
        user.person = ensure_hub_user(user)
        return user

    return make


@pytest.fixture
def luis(make_user):
    """Luis, an employee of business A."""
    return make_user("luis", first_name="Luis", last_name="Gil")


@pytest.fixture
def ana(make_user):
    """Ana, another employee of business A."""
    return make_user("ana", first_name="Ana", last_name="Ruiz")


@pytest.fixture
def citas(luis, ana):
    """citas@, which Luis and Ana see."""
    return make_account("citas@salon.example", people=(luis.person, ana.person))


@pytest.fixture
def lucia(citas):
    """A conversation of citas@ with Lucía: her email asks the reply to go to another address of hers."""
    conversation = make_conversation(citas, "lucia@cliente.example", contact_name="Lucía Ferrer", subject="Cena")
    make_message(
        conversation,
        "m1@cliente.example",
        from_address="lucia@cliente.example",
        from_name="Lucía Ferrer",
        subject="Cena",
        text="¿Tenéis sitio el viernes?",
        references="m0@cliente.example",
        reply_to=[{"address": "reservas@cliente.example", "name": "Lucía"}],
        sent_at=NOW - dt.timedelta(hours=1),
    )
    return conversation


@pytest.fixture
def clock(monkeypatch):
    """A clock the test moves: it starts at ``NOW``."""
    moment = {"now": NOW}
    monkeypatch.setattr(timezone, "now", lambda: moment["now"])

    def move(seconds: float) -> None:
        moment["now"] += dt.timedelta(seconds=seconds)

    return move


@pytest.fixture
def owner(make_user):
    """Marta, the owner of business A."""
    return make_user("marta", role="hub_owner", first_name="Marta")


@pytest.fixture
def owner_client(client, owner):
    """A browser where the owner of business A is signed in."""
    client.force_login(owner)
    return client


def post(client, path: str, data: dict):
    """A JSON POST to the API route ``path`` of business A's host."""
    return client.post(f"/api{path}", json.dumps(data), content_type="application/json", HTTP_HOST=HOST)


def as_person(user, role: str = "hub_employee", scope: Scope = A, language: str = "en") -> OperationContext:
    """The context of the signed-in ``user`` (a ``make_user`` one) with ``role``'s permissions."""
    return ctx_for(role, scope, actor=user, language=language)


@pytest.fixture
def mailbox(fake_mail):
    """The fake servers' mailbox of ``MAILBOX`` (``fake_mail`` is the module's own fixture, ``tests/fake_mail.py``)."""
    return fake_mail.add_user(MAILBOX, MAILBOX_PASSWORD)


@pytest.fixture(autouse=True)
def english():
    """Each test starts in English: an earlier request (LocaleMiddleware) may have left another one."""
    with translation.override("en"):
        yield


@pytest.fixture(autouse=True)
def credentials_key(settings):
    """The key that seals the passwords (the Hub's kept secrets' key); a test that needs it missing empties it."""
    settings.FLOW_SECRETS_KEY = TEST_CREDENTIALS_KEY


def _is_address(host: str) -> bool:
    try:
        ipaddress.ip_address(host)
    except ValueError:
        return False
    return True


@pytest.fixture
def public_names(monkeypatch):
    """Every name resolves to ``PUBLIC``; an address, and ``localhost``, resolve as they do (the fake servers')."""
    real = socket.getaddrinfo

    def resolver(host, port, *args, **kwargs):
        if host == "localhost" or _is_address(host):
            return real(host, port, *args, **kwargs)
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", (PUBLIC, port))]

    monkeypatch.setattr(socket, "getaddrinfo", resolver)


def requested(url: str) -> respx.Route:
    """The route of a GET of ``url`` as the Hub sends it once ``public_names`` resolved its name: to ``PUBLIC``, with
    the name as its host."""
    name = urlsplit(url).netloc
    return respx.get(url__startswith=url.replace(name, PUBLIC, 1), headers={"host": name})


@pytest.fixture
def opened(monkeypatch) -> list[tuple]:
    """Where the Hub opened a connection from now on (``socket.create_connection``), each made as asked."""
    made: list[tuple] = []
    real = socket.create_connection

    def create_connection(address, *args, **kwargs):
        made.append(address)
        return real(address, *args, **kwargs)

    monkeypatch.setattr(socket, "create_connection", create_connection)
    return made


class MailDns:
    """The name server and the servers at a domain's usual names, as the tests see them: no domain has MX records and
    no usual name answers until a test says so. ``mx`` holds a domain's records (``"10 mx1.mail.ovh.net."``) or the
    error its lookup raises, and ``asked`` each domain looked up; ``answering``, the ``(host, port)`` that answer as a
    mail server, and ``tried`` each one knocked on."""

    def __init__(self):
        self.mx: dict[str, list[str] | Exception] = {}
        self.asked: list[str] = []
        self.answering: set[tuple[str, int]] = set()
        self.tried: list[tuple[str, int]] = []

    def resolve(self, name, kind, *args, **kwargs):
        assert kind == "MX"
        self.asked.append(str(name))
        records = self.mx.get(str(name).lower().rstrip("."))
        if records is None:
            raise dns.resolver.NXDOMAIN
        if isinstance(records, Exception):
            raise records
        return [dns.rdata.from_text(dns.rdataclass.IN, dns.rdatatype.MX, record) for record in records]

    def answers(self, endpoint, *, timeout: float) -> bool:
        self.tried.append((endpoint.host, endpoint.port))
        return (endpoint.host, endpoint.port) in self.answering


@pytest.fixture(autouse=True)
def mail_dns(monkeypatch) -> MailDns:
    """No test of the inbox asks a real name server for MX records nor knocks on a usual name's server."""
    world = MailDns()
    monkeypatch.setattr(dns.resolver, "resolve", world.resolve)
    monkeypatch.setattr(discovery, "imap_answers", world.answers)
    monkeypatch.setattr(discovery, "smtp_answers", world.answers)
    return world
