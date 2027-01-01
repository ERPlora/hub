"""Fixtures of the verifactu tests: contexts per role, the real apps a record is born from (Invoicing's issuer and
its documents, made through Invoicing's own operations, never by hand) and the outbox's delivery to VeriFactu's
reaction, in place of the relay.

The only stand-in is the SaaS's gateway (``gateway_answers``): its transport is replaced and it answers with the
AEAT's **real** answers kept in ``fixtures/`` (accepted, accepted with errors, duplicate, fault), rewritten only
to name the invoices of the test. Nothing the AEAT says is invented.

Every test that uses the database works as production does: inside the business ``A``'s own database
(``in_business_a``), never on control's. A test of two businesses also enters the business ``B``'s
(``in_business_b``).
"""

import base64
import datetime as dt
import re
import socket
from contextlib import contextmanager
from pathlib import Path

import pytest
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.serialization import pkcs12
from cryptography.x509.oid import ExtendedKeyUsageOID, NameOID
from django.contrib.auth import get_user_model
from django.contrib.messages.storage.fallback import FallbackStorage
from django.contrib.sessions.backends.db import SessionStore
from django.test import RequestFactory, TestCase
from django.utils import translation
from live.context import OperationContext, Scope, system_context
from live.meta import all_live_app_configs, permissions_for_role
from live.operations import get

from apps.verifactu import certificates, gateway
from apps.verifactu.models.config import OwnCertificate
from base import outbound, scheduler
from base.admin import ADMIN_HUB_SESSION_KEY
from base.tenancy.context import current_alias, use_hub
from base.tenancy.tests.business import (
    HOST,
    HUB_DB,
    HUB_DB_COMMITTED,
    A,
    B,
    factory_data,
    factory_data_b,
    in_business_a,
)
from base.tenancy.tests.concurrency import plan_with_room

# pytest explains a failed assert only in test files unless told: the admin tests' shared checks live in their own
# module.
pytest.register_assert_rewrite("apps.verifactu.tests.admin_checks")

FIXTURES = Path(__file__).parent / "fixtures"
ISSUER = {
    "legal_name": "Peluquería Ana SL",
    "tax_id": "B12345674",
    "address": "Calle Mayor 1",
    "postal_code": "28001",
    "city": "Madrid",
    "province": "Madrid",
}
RECIPIENT = {
    "customer_name": "Talleres Pérez SL",
    "customer_tax_id": "B12345674",
    "customer_address": "Calle Luna 3, Madrid",
}
PLATFORM = "hubs.localhost:8000"
RECORDS = "/admin/verifactu/record/"


def ctx_for(
    role: str = "hub_admin",
    scope: Scope = A,
    actor: str = "tester",
    language: str = "en",
) -> OperationContext:
    """The context a user with ``role`` on ``scope`` gets (owner and admin: every declared permission)."""
    configs = all_live_app_configs()
    if role in ("hub_owner", "hub_admin"):
        permissions = frozenset(p for config in configs for p in config.permissions)
    else:
        permissions = permissions_for_role(configs, role)
    return OperationContext(
        scope=scope, actor=actor, permissions=permissions, language=language
    )


def run(name: str, data: dict | None = None, ctx: OperationContext | None = None):
    """Runs the operation ``name`` with ``data`` as its input (validated as a route would)."""
    op = get(name)
    return op(ctx or ctx_for(), op.input.model_validate(data or {}))


def after_commit():
    """``with after_commit():`` runs, when the block ends, what its operations of the business at work left for after
    their COMMIT (``base.outbound``): inside a test's transaction that COMMIT never comes."""
    return TestCase.captureOnCommitCallbacks(using=current_alias(), execute=True)


@contextmanager
def sendings_lost(monkeypatch):
    """What is sealed meanwhile never sends itself: its process died right after the COMMIT."""
    with monkeypatch.context() as dead:
        dead.setattr(outbound, "after_commit", lambda *args: None)
        yield


def deliver(name: str, scope: Scope = A, index: int = 0):
    """Hands the ``index``-th newest ``name`` event of the outbox to VeriFactu's reaction, as the relay will."""
    from live.models import OutboxEvent

    from apps.verifactu import events

    event = OutboxEvent.objects.filter(name=name).order_by("-created_at", "-id")[index]
    return events.react(scope, event.name, event.payload)


def manual(lines=None, **more):
    """An invoice issued by hand through Invoicing's own operation (an F1 with a customer, or a ticket F2)."""
    data = {
        "lines": lines
        or [
            {
                "description": "Course",
                "quantity": "1",
                "unit_price": 1000,
                "tax_rate": "21",
            }
        ],
        **more,
    }
    return run("invoice.invoice.create", data)


def ticket(scope: Scope = A):
    """A one-line ticket issued in the business of ``scope`` through Invoicing's own operation."""
    lines = [{"description": "Cut", "quantity": "1", "unit_price": 1000, "tax_rate": "21"}]
    return run("invoice.invoice.create", {"lines": lines, "series_code": "TICKET"}, ctx_for(scope=scope))


def codes(waits) -> set[str]:
    return {wait.code for wait in waits}


def business_in(country: str, slug: str = A.key) -> None:
    """The country erplora.com registered for the business of ``slug`` (``PUT /internal/hubs/{id}``)."""
    from base.models import Hub  # the models are not loaded yet when this module is

    Hub.objects.filter(slug=slug).update(country=country)


@pytest.fixture
def poland_and_spain(hub_a, hub_b) -> tuple[Scope, Scope]:
    """The scopes of two real hubs: ``hub_a``'s business registered in Poland, ``hub_b``'s in Spain."""
    business_in("PL", hub_a.slug)
    business_in("ES", hub_b.slug)
    return Scope("host", hub_a.slug), Scope("host", hub_b.slug)


@pytest.fixture
def in_business_b(hub_b):
    """``in_business_b()``: the business ``B`` (``hub_b``) entered until the block ends."""
    assert hub_b.slug == B.key, f"hub_b is {hub_b.slug!r}, not the scope B of these tests"
    return lambda: use_hub(hub_b)


@pytest.fixture(autouse=True)
def english():
    with translation.override("en"):
        yield


@pytest.fixture
def make_user(db):
    def make(username: str = "ana", *, host: str | None = A.key, role: str = "hub_admin"):
        from django.contrib.auth import get_user_model

        from base.models import Membership

        user = get_user_model().objects.create_user(username=username, password="pw")
        if host is not None:
            Membership.objects.create(user=user, host=host, role=role)
        return user

    return make


@pytest.fixture
def invoice_does_not_seal(monkeypatch):
    """Invoicing's emission finds no VeriFactu to ask (it answers «unavailable»): the invoice is issued without
    its record, which only a direct call or the reaction to its notice seals. The rest of Invoicing is real."""
    from live.operations import UnknownOperation

    from apps.invoice.services import issuing as invoicing

    real = invoicing.get_operation

    def get_operation(name):
        if name == invoicing.VERIFACTU_RECORD:
            raise UnknownOperation(name)
        return real(name)

    monkeypatch.setattr(invoicing, "get_operation", get_operation)


@pytest.fixture
def at_emission(monkeypatch):
    """``at_emission(change)``: when Invoicing's emission asks VeriFactu for the record, the invoice's row is first
    changed behind Invoicing's back with ``change(row)`` (in the emission's transaction, outside VeriFactu's
    savepoint), so VeriFactu's real operation sees a document it must refuse right at the emission."""
    from apps.invoice.services import issuing as invoicing
    from apps.invoice.models import Invoice

    real = invoicing.get_operation

    def install(change):
        def get_operation(name):
            operation = real(name)
            if name != invoicing.VERIFACTU_RECORD:
                return operation

            def twisted(ctx, data):
                row = Invoice.objects.get(pk=data.invoice_id)
                Invoice.objects.filter(pk=row.pk).update(**change(row))
                return operation(ctx, data)

            twisted.input = operation.input
            return twisted

        monkeypatch.setattr(invoicing, "get_operation", get_operation)

    return install


@pytest.fixture
def committed_factory_data(factory_data):
    """A transactional test starts from flushed businesses: the business ``A``'s factory data and issuer."""
    run("invoice.issuer.update", ISSUER)


def committed(test):
    """A test on committed data, the business ``A``'s factory data and issuer planted again: for what reads or keeps on
    connections of its own, or loses its session."""
    return HUB_DB_COMMITTED(pytest.mark.usefixtures("committed_factory_data")(test))


@pytest.fixture
def committed_factory_data_b(factory_data_b, in_business_b):
    """The business ``B``'s factory data and issuer, for a transactional test that works in it too."""
    with in_business_b():
        run("invoice.issuer.update", ISSUER, ctx_for(scope=B))


@pytest.fixture
def db_dsn(django_db_setup):
    """DSN of control's test database, for raw psycopg sessions: every business's live notices are sent there, each on
    its scope's channel (``live.outbox.notify``)."""
    from django.db import connections
    from psycopg.conninfo import make_conninfo

    params = connections["default"].settings_dict
    return make_conninfo(
        dbname=params["NAME"],
        user=params["USER"],
        password=params["PASSWORD"],
        host=params["HOST"],
        port=params["PORT"],
    )


@pytest.fixture
def issuer(db):
    return run("invoice.issuer.update", ISSUER)


@pytest.fixture
def staff(db):
    users = get_user_model().objects
    return users.filter(username="staff").first() or users.create_superuser("staff", password="pw")


@pytest.fixture
def request_of(staff):
    def make(hub: str | None = A.key):
        request = RequestFactory().post(RECORDS)
        request.user = staff
        request.session = SessionStore()
        if hub:
            request.session[ADMIN_HUB_SESSION_KEY] = hub
        request._messages = FallbackStorage(request)
        return request

    return make


@pytest.fixture
def certificate_key(settings):
    """The key that keeps the own certificates, as on a server set up (a test without it says so)."""
    settings.FISCAL_CERTIFICATE_KEY = certificates.generate_key()


@pytest.fixture
def storage(settings):
    settings.FISCAL_CERTIFICATE_KEY = certificates.generate_key()
    return settings


@pytest.fixture
def offline(monkeypatch):
    """Nothing may leave the machine: a connection opened from Python fails the test (the database's is not)."""

    def refuse(*args, **kwargs):
        raise AssertionError(f"a test opened a connection: {args!r}")

    monkeypatch.setattr(socket.socket, "connect", refuse)
    monkeypatch.setattr(socket, "create_connection", refuse)


#: Half a minute before minute 23, when VeriFactu's certificate check falls due.
WORKER_STARTED = dt.datetime(2026, 11, 19, 3, 22, 30, tzinfo=dt.UTC)


def schedule_alone(key: str) -> dt.datetime:
    """Only the task ``key`` on the scheduler, written as the worker would at ``WORKER_STARTED``; its first time."""
    (task,) = [task for task in scheduler.tasks() if task.key == key]
    scheduler.sync(WORKER_STARTED, declared=[task])
    return scheduler.next_after(task.cron, WORKER_STARTED)


#: Each record a submission carries: (Alta | Anulacion, its own invoice number), never its RegistroAnterior's.
OWN_RECORD = re.compile(
    r"<sum:RegistroFactura><sum1:Registro(Alta|Anulacion)><sum1:IDVersion>1\.0</sum1:IDVersion><sum1:IDFactura>"
    r"<sum1:IDEmisorFactura(?:Anulada)?>[^<]*</sum1:IDEmisorFactura(?:Anulada)?>"
    r"<sum1:NumSerieFactura(?:Anulada)?>([^<]*)<"
)


def records_of(envelope: str) -> list[tuple[str, str]]:
    return OWN_RECORD.findall(envelope)


def aeat_answer(name: str, records: list[tuple[str, str]] | None = None) -> str:
    """A real answer of the AEAT's preproduction, its line repeated for each (operation, number) of the test."""
    body = FIXTURES.joinpath(name).read_text(encoding="utf-8")
    if not records:
        return body
    found = re.search(r"<tikR:RespuestaLinea>.*?</tikR:RespuestaLinea>", body, re.DOTALL)
    line = found.group(0)
    original = re.search(r"<tik:NumSerieFactura>(.*?)</tik:NumSerieFactura>", line).group(1)
    lines = "".join(
        line.replace(original, number).replace(
            "<tik:TipoOperacion>Alta</tik:TipoOperacion>", f"<tik:TipoOperacion>{operation}</tik:TipoOperacion>"
        )
        for operation, number in records
    )
    return body.replace(line, lines)


def paged(body: str, last: tuple[str, str, str]) -> str:
    """A real query answer as the AEAT gives it when more follow (RespuestaConsultaLR.xsd; the AEAT's web service
    description, section 6.4.3):
    ``IndicadorPaginacion`` S and ``ClavePaginacion`` naming its last record (nif, number, dd-mm-yyyy).
    The preproduction never paginated for us (it takes over 10,000 records), so only these two fields change."""
    nif, number, day = last
    key = (
        f"<tikLRRC:ClavePaginacion><tik:IDEmisorFactura>{nif}</tik:IDEmisorFactura>"
        f"<tik:NumSerieFactura>{number}</tik:NumSerieFactura>"
        f"<tik:FechaExpedicionFactura>{day}</tik:FechaExpedicionFactura></tikLRRC:ClavePaginacion>"
    )
    closing = "</tikLRRC:RespuestaConsultaFactuSistemaFacturacion>"
    return body.replace(
        "<tikLRRC:IndicadorPaginacion>N</tikLRRC:IndicadorPaginacion>",
        "<tikLRRC:IndicadorPaginacion>S</tikLRRC:IndicadorPaginacion>",
    ).replace(closing, key + closing)


@pytest.fixture
def gateway_answers(settings, monkeypatch):
    """The SaaS's gateway configured, its transport replaced: ``set(reply)`` fixes what the next calls answer
    (a ``gateway.Reply``, or a callable of the call's payload); ``calls`` keeps what was handed to it."""
    settings.VERIFACTU_GATEWAY_URL = "http://saas.internal:8001"

    class Fake:
        calls: list[tuple[str, dict]] = []
        reply = None

        def set(self, reply):
            self.reply = reply

        def answer(self, path, payload):
            self.calls.append((path, payload))
            reply = self.reply
            return reply(payload) if callable(reply) else reply

    fake = Fake()
    fake.calls = []
    monkeypatch.setattr(gateway, "_reply", fake.answer)
    return fake


def answering(name: str = "desglose_mixed_2026-09-22.xml"):
    """The gateway hands back the AEAT's real answer ``name`` for every record of the submission."""

    def reply(payload):
        return gateway.Reply(
            kind=gateway.ANSWERED, aeat_status=200, aeat_body=aeat_answer(name, records_of(payload["envelope"]))
        )

    return reply


#: One record of the AEAT's real query answer (RespuestaConsultaLR.xsd): its IDFactura, its own fingerprint (the
#: ``tikLRRC:Huella`` directly under DatosRegistroFacturacion, never RegistroAnterior's ``tik:Huella``) and its state.
QUERIED_RECORD = re.compile(
    r"<tikLRRC:RegistroRespuestaConsultaFactuSistemaFacturacion>.*?"
    r"</tikLRRC:RegistroRespuestaConsultaFactuSistemaFacturacion>",
    re.DOTALL,
)


def aeat_holds(*records, state: str = "Correcto"):
    """The AEAT's real query answer (``consulta_preproduccion_2026-08-01.xml``, four records of ERPlora's NIF) with
    one more record for each of ``records``: the answer's first one, rewritten only to name the record of the test
    (issuer, number, date and fingerprint) and ``state``. Without ``records``, the answer as it came."""
    body = FIXTURES.joinpath("consulta_preproduccion_2026-08-01.xml").read_text(encoding="utf-8")
    model = QUERIED_RECORD.search(body).group(0)
    added = ""
    for record in records:
        item = re.sub(
            r"<tikLRRC:IDFactura>.*?</tikLRRC:IDFactura>",
            f"<tikLRRC:IDFactura><tik:IDEmisorFactura>{record.issuer_nif}</tik:IDEmisorFactura>"
            f"<tik:NumSerieFactura>{record.invoice_number}</tik:NumSerieFactura>"
            f"<tik:FechaExpedicionFactura>{record.issue_date:%d-%m-%Y}</tik:FechaExpedicionFactura>"
            "</tikLRRC:IDFactura>",
            model,
            count=1,
            flags=re.DOTALL,
        )
        item = re.sub(
            r"<tikLRRC:Huella>[^<]*</tikLRRC:Huella>",
            f"<tikLRRC:Huella>{record.fingerprint}</tikLRRC:Huella>",
            item,
            count=1,
        )
        item = item.replace(
            "<tikLRRC:EstadoRegistro>Correcto</tikLRRC:EstadoRegistro>",
            f"<tikLRRC:EstadoRegistro>{state}</tikLRRC:EstadoRegistro>",
        )
        added += item
    return gateway.Reply(
        kind=gateway.ANSWERED, aeat_status=200, aeat_body=body.replace(model, added + model, 1)
    )


@pytest.fixture
def scope_b():
    return system_context(B)


#: The eIDAS QcStatements extension (RFC 3739) and, inside it, a QcType statement naming the eSeal
#: (0.4.0.1862.1.6 → 0.4.0.1862.1.6.2), DER-encoded by hand: the library writes it, it does not build it.
QC_STATEMENTS = x509.ObjectIdentifier("1.3.6.1.5.5.7.1.3")
QC_TYPE_ESEAL = bytes.fromhex("3015" + "3013" + "06060400" + "8e460106" + "3009" + "060704008e46010602")
TEST_AUTHORITY = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "ERPlora Test Authority")])
_KEYS: list = []


def make_p12(
    *,
    org_id: str | None = "VATES-B12345674",
    serial: str | None = "12345678Z",
    client_auth: bool | None = True,
    days: int = 365,
    password: bytes = b"secret",
    eseal: bool = False,
    self_signed: bool = False,
    expires_at: dt.datetime | None = None,
) -> bytes:
    """A .p12 made for the test (never a real certificate) whose subject and usages are the ones asked: ``None``
    leaves an attribute (or the Extended Key Usage) out. ``TEST_AUTHORITY``, an authority made up by the test, issues
    it, or its own key signs it. It expires ``days`` from now, or at ``expires_at`` to the second."""
    key, authority_key = _keys()
    attributes = [x509.NameAttribute(NameOID.COMMON_NAME, "ACME SL")]
    if org_id:
        attributes.append(x509.NameAttribute(NameOID.ORGANIZATION_IDENTIFIER, org_id))
    if serial:
        attributes.append(x509.NameAttribute(NameOID.SERIAL_NUMBER, serial))
    name = x509.Name(attributes)
    now = expires_at - dt.timedelta(days=days) if expires_at else dt.datetime.now(dt.UTC)
    builder = (
        x509.CertificateBuilder()
        .subject_name(name)
        .issuer_name(name if self_signed else TEST_AUTHORITY)
        .public_key(key.public_key())
        .serial_number(1)
        .not_valid_before(now - dt.timedelta(days=max(1, -days + 1)))
        .not_valid_after(now + dt.timedelta(days=days))
    )
    if client_auth is not None:
        usages = (
            [ExtendedKeyUsageOID.CLIENT_AUTH]
            if client_auth
            else [ExtendedKeyUsageOID.EMAIL_PROTECTION]
        )
        builder = builder.add_extension(x509.ExtendedKeyUsage(usages), critical=False)
    if eseal:
        builder = builder.add_extension(
            x509.UnrecognizedExtension(QC_STATEMENTS, QC_TYPE_ESEAL), critical=False
        )
    signer = key if self_signed else authority_key
    cert = builder.sign(signer, hashes.SHA256())
    return pkcs12.serialize_key_and_certificates(
        b"test", key, cert, None, serialization.BestAvailableEncryption(password)
    )


def _keys() -> list:
    while len(_KEYS) < 2:
        _KEYS.append(rsa.generate_private_key(public_exponent=65537, key_size=2048))
    return _KEYS


def b64(data: bytes) -> str:
    return base64.b64encode(data).decode()


def accepted_by_the_aeat_of_testing() -> None:
    """The own certificate as the AEAT's test environment leaves it once it accepts a submission presented with it
    (``test_certificate_proof`` shows how): what going live with it needs."""
    OwnCertificate.objects.update(aeat_proof=OwnCertificate.Proof.ACCEPTED)
