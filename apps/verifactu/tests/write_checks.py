"""What the tests of VeriFactu's writes share: a ticket issued through Invoicing and its record, the code of a refusal,
the events in the outbox, a server open to real filing, an own certificate kept or uploaded, and the AEAT's answer to
a query of its records.
"""

import datetime as dt

import pytest
from django.utils import timezone
from live.errors import Conflict
from live.models import OutboxEvent

from apps.verifactu import certificates, gateway
from apps.verifactu.models.config import OwnCertificate
from apps.verifactu.tests.conftest import FIXTURES, b64, make_p12, manual, run

ISSUER_NIF = "B12345674"


def open_production(settings) -> None:
    """What going live needs of the server: ERPlora opened real filing on it, and it has the gateway."""
    settings.VERIFACTU_PRODUCTION_ENABLED = True
    settings.VERIFACTU_GATEWAY_URL = "http://saas.internal:8001"


def create(invoice, ctx=None):
    return run("verifactu.record.create", {"invoice_id": str(invoice.id)}, ctx)


def ticket(price=1000):
    return manual(
        [
            {
                "description": "Cut",
                "quantity": "1",
                "unit_price": price,
                "tax_rate": "21",
            }
        ],
        series_code="TICKET",
    )


def code_of(call) -> str:
    with pytest.raises(Conflict) as refused:
        call()
    return refused.value.code


def outbox(name: str) -> list[dict]:
    return [
        event.payload
        for event in OutboxEvent.objects.filter(name=name).order_by("created_at", "id")
    ]


def own_certificate(days: float = 400) -> OwnCertificate:
    """A certificate as an upload leaves it once the AEAT's test environment accepted it (the route reads its expiry)."""
    return OwnCertificate.objects.create(
        holder="ACME SL", holder_tax_id=ISSUER_NIF, kind="representative", aeat_proof=OwnCertificate.Proof.ACCEPTED,
        expires_at=timezone.now() + dt.timedelta(days=days),
        sealed_blob=certificates.seal(make_p12(), "secret"),
        uploaded_by="ana",
    )


def upload(p12: bytes | None = None, password: str = "secret", ctx=None):
    return run(
        "verifactu.certificate.upload",
        {"p12_base64": b64(p12 or make_p12()), "password": password},
        ctx,
    )


def query_reply(name="consulta_preproduccion_2026-08-01.xml"):
    body = FIXTURES.joinpath(name).read_text()
    return gateway.Reply(kind=gateway.ANSWERED, aeat_status=200, aeat_body=body)
