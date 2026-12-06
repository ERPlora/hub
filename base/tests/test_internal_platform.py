"""The SaaS's door to ERPlora's platform hub: ``/internal/platform/invoices``, signed as every ``/internal`` call
(``base.internal``), as the SaaS's ``hubs/hub_client.py`` calls it.

- ``GET …/health``: 200 ``{"status": "ok"}`` only when the platform hub has its issuer and VeriFactu answers; else 503
  ``{"status": "unconfigured", "detail"}`` (the SaaS's gate before charging live).
- ``POST …``: the body of ``platform_payload()`` → 201 ``{"status", "qr", "error": null}``; the same invoice again →
  200 with the same; a body out of contract → 422 with the error envelope.
- ``GET …/{id}``: its status, 404 ``invoice.platform_unknown`` when it never arrived; ``GET …/{id}/pdf``: its PDF.

Every view runs its operation as the system on the platform hub's row, under the name it has.
"""

import copy
import json

import pytest
from django.conf import settings as deployed
from django.db import OperationalError

from apps.invoice.models import Invoice
from apps.invoice.tests.test_platform import BODY, free_month
from apps.invoice.tests.test_platform_invoices import PLATFORM, PLATFORM_ISSUER, system
from apps.invoice.tests.conftest import run
from apps.verifactu.models.records import Record
from base.tenancy import identity
from base.tenancy.context import use_hub
from base.tenancy.identity import HubIdentityMismatch
from base.tenancy.tests.business import HUB_DB
from base.tests.test_internal import code, signed
from control.models.hubs import Hub
from live.context import Scope, system_context

#: The door opens the platform hub's database itself: each test enters it only to read it.
pytestmark = [HUB_DB]

ROOT = "/internal/platform/invoices"
HOST = "hub.erplora.internal"


def post(client, body, **more):
    return signed(
        client, "post", ROOT, body, host="hubs.localhost", with_v2=True, **more
    )


def get(client, path, **more):
    """A GET as the SaaS signs it: an empty body, v1 and v2 (the path)."""
    return signed(client, "get", path, b"", host="hubs.localhost", with_v2=True, **more)


@pytest.fixture
def platform_row(hub_a, settings):
    """The platform hub's row in the registry, ready on a database of its own (``hub_a``), as ``create_platform_hub``
    leaves it."""
    assert hub_a.slug == PLATFORM.key
    Hub.objects.filter(pk=hub_a.pk).update(is_platform=True)
    settings.PLATFORM_HUB_SLUG = PLATFORM.key
    return hub_a


@pytest.fixture
def platform_hub(platform_row, settings):
    settings.ERPLORA_ENVIRONMENT = "pre"
    with use_hub(platform_row):
        run("invoice.issuer.update", PLATFORM_ISSUER, system())


def invoices() -> list[Invoice]:
    """ERPlora's invoices in the platform hub's own database."""
    with use_hub(Hub.objects.get(slug=deployed.PLATFORM_HUB_SLUG)):
        return list(Invoice.objects.all())


# Health


def test_health_is_ok_with_its_issuer(client, platform_hub):
    answer = get(client, f"{ROOT}/health")

    assert (answer.status_code, answer.json()) == (200, {"status": "ok"})


def test_health_without_an_issuer_is_503_and_says_why(client, platform_row):
    answer = get(client, f"{ROOT}/health")

    assert answer.status_code == 503
    assert answer.json()["status"] == "unconfigured"
    assert "issuer" in answer.json()["detail"]


def test_without_the_platform_hub_in_the_registry_it_is_503_and_says_how_to_make_it(client, db, settings):
    settings.PLATFORM_HUB_SLUG = PLATFORM.key

    health = get(client, f"{ROOT}/health")
    issued = post(client, BODY)

    assert health.status_code == 503 and "create_platform_hub" in health.json()["detail"]
    assert (issued.status_code, code(issued)) == (503, "base.platform_hub_missing")


def test_a_platform_hub_without_its_own_database_is_503_and_says_how_to_make_it(client, db, settings):
    """Its row is there but its data is still in control's: never run there, nor on control."""
    settings.PLATFORM_HUB_SLUG = "erplora"
    Hub.objects.create(slug="erplora", status=Hub.Status.READY, is_platform=True)

    issued = post(client, BODY)
    health = get(client, f"{ROOT}/health")

    assert (issued.status_code, code(issued)) == (503, "base.platform_hub_missing")
    assert health.status_code == 503 and "create_platform_hub" in health.json()["detail"]


def test_the_platform_hub_issues_in_its_own_database_and_nowhere_else(client, hub_a, settings):
    """The platform hub is a business with its own database (``is_platform``): its invoices go there."""
    Hub.objects.filter(pk=hub_a.pk).update(is_platform=True)
    settings.PLATFORM_HUB_SLUG = hub_a.slug
    settings.ERPLORA_ENVIRONMENT = "pre"
    with use_hub(hub_a):
        run("invoice.issuer.update", PLATFORM_ISSUER, system_context(Scope("host", hub_a.slug)))

    answer = post(client, BODY)

    assert answer.status_code == 201
    with use_hub(hub_a):
        assert Invoice.objects.count() == 1


@pytest.mark.parametrize("slug", ["erp", "erplora"], ids=["renamed", "not-renamed-yet"])
def test_an_invoice_reaches_its_hub_under_its_name_and_the_one_it_had_before(client, hub_a, hub_b, settings, slug):
    """While its row is renamed, the SaaS's invoices reach the same hub, and no other business holds one."""
    settings.ERPLORA_ENVIRONMENT = "pre"
    Hub.objects.filter(pk=hub_a.pk).update(slug=slug, is_platform=True)
    with use_hub(Hub.objects.get(pk=hub_a.pk)):
        run("invoice.issuer.update", PLATFORM_ISSUER, system_context(Scope("host", slug)))

    health = get(client, f"{ROOT}/health")
    issued = post(client, BODY)
    again = post(client, BODY)

    assert (health.status_code, issued.status_code, again.status_code) == (200, 201, 200)
    with use_hub(Hub.objects.get(pk=hub_a.pk)):
        assert (Invoice.objects.count(), Record.objects.count()) == (1, 1)
    with use_hub(hub_b):
        assert (Invoice.objects.count(), Record.objects.count()) == (0, 0)


def test_a_business_under_its_name_never_takes_erploras_invoices(client, hub_a):
    Hub.objects.filter(pk=hub_a.pk).update(slug="erp")

    issued = post(client, BODY)

    assert (issued.status_code, code(issued)) == (503, "base.platform_hub_missing")
    with use_hub(Hub.objects.get(pk=hub_a.pk)):
        assert not Invoice.objects.exists()


@pytest.mark.parametrize(
    ("failure", "level"),
    [
        # Unreachable now: it passes, a warning.
        (OperationalError("connection refused"), "WARNING"),
        # A database that says it is another hub: an alarm, as on a hub's host (base.middleware).
        (HubIdentityMismatch("another hub's database"), "CRITICAL"),
    ],
)
def test_a_platform_hub_database_that_fails_is_503_and_logged_as_every_internal_door(
    client, platform_row, monkeypatch, caplog, failure, level
):
    def failing(alias, hub_id):
        raise failure

    monkeypatch.setattr(identity, "_verified", set())
    monkeypatch.setattr(identity, "verify", failing)

    answer = post(client, BODY)

    assert answer.status_code == 503 and code(answer) == "base.hub_unavailable"
    [logged] = [record for record in caplog.records if record.name == "base.internal"]
    assert logged.levelname == level and f"hub={platform_row.slug}" in logged.getMessage()


def test_health_unsigned_is_401(client, platform_hub):
    answer = client.get(f"{ROOT}/health", HTTP_HOST="hubs.localhost")

    assert (answer.status_code, code(answer)) == (401, "internal.unsigned")


# Issuing


def test_an_invoice_is_issued_with_its_qr(client, platform_hub):
    answer = post(client, BODY)

    assert answer.status_code == 201
    body = answer.json()
    assert set(body) == {"status", "qr", "error"}
    assert (body["status"], body["error"]) == ("issued", None)
    assert body["qr"].startswith("https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR?")
    [invoice] = invoices()
    assert invoice.platform_ref is not None


def test_a_free_month_is_issued_with_its_record_sealed_at_zero_and_its_pdf(client, platform_hub):
    answer = post(client, free_month())

    assert answer.status_code == 201
    assert (answer.json()["status"], answer.json()["error"]) == ("issued", None)
    assert "&importe=0.00" in answer.json()["qr"]
    with use_hub(Hub.objects.get(slug=deployed.PLATFORM_HUB_SLUG)):
        [record] = Record.objects.filter(invoice__platform_ref=BODY["id"])
        assert record.fingerprint and record.qr_url == answer.json()["qr"]
        assert "<sum1:ImporteTotal>0.00</sum1:ImporteTotal>" in record.xml
        [line] = record.invoice.lines.all()
        assert (line.unit_price, line.discount_amount, line.base_amount) == (2999, 2999, 0)
    pdf = get(client, f"{ROOT}/{BODY['id']}/pdf")
    assert (pdf.status_code, pdf["Content-Type"]) == (200, "application/pdf")
    assert pdf.content.startswith(b"%PDF-")


def test_a_negative_discount_is_422_with_its_field(client, platform_hub):
    body = free_month()
    body["lines"][0]["discount_cents"] = -1

    answer = post(client, body)

    assert (answer.status_code, code(answer)) == (422, "internal.payload_invalid")
    assert any("discount_cents" in field for field in answer.json()["error"]["fields"])
    assert invoices() == []


def test_posting_it_again_answers_the_same_with_200(client, platform_hub):
    first = post(client, BODY)

    again = post(client, BODY)

    assert (again.status_code, again.json()) == (200, first.json())
    assert len(invoices()) == 1


def test_it_answers_on_the_private_name_of_the_hub_too(client, platform_hub, settings):
    settings.ALLOWED_HOSTS = [*settings.ALLOWED_HOSTS, HOST]

    answer = signed(client, "post", ROOT, BODY, host=HOST, with_v2=True)

    assert answer.status_code == 201


def test_a_body_out_of_contract_is_422_with_the_fields(client, platform_hub):
    body = copy.deepcopy(BODY)
    del body["lines"]

    answer = post(client, body)

    assert answer.status_code == 422
    error = answer.json()["error"]
    assert error["code"] == "internal.payload_invalid"
    assert "lines" in error["fields"]
    assert invoices() == []


def test_a_body_that_is_no_json_object_is_422(client, platform_hub):
    answer = post(client, b"[1, 2]")

    assert (answer.status_code, code(answer)) == (422, "internal.payload_invalid")


def test_a_refusal_of_the_operation_keeps_its_code(client, platform_hub):
    body = copy.deepcopy(BODY)
    body["tax_treatment"] = "mystery"
    body["lines"][0]["tax_treatment"] = "mystery"

    answer = post(client, body)

    assert (answer.status_code, code(answer)) == (
        422,
        "invoice.platform_tax_treatment_unknown",
    )


def test_a_signature_over_another_body_is_401(client, platform_hub):
    raw = json.dumps(BODY).encode()
    answer = signed(
        client, "post", ROOT, raw, host="hubs.localhost", secret="not-the-secret"
    )

    assert (answer.status_code, code(answer)) == (401, "internal.unsigned")
    assert invoices() == []


def test_issuing_is_a_post(client, platform_hub):
    assert get(client, ROOT).status_code == 405


# Status and PDF


def test_its_status(client, platform_hub):
    issued = post(client, BODY).json()

    answer = get(client, f"{ROOT}/{BODY['id']}")

    assert (answer.status_code, answer.json()) == (200, issued)


def test_the_status_of_an_invoice_that_never_arrived_is_404(client, platform_hub):
    answer = get(client, f"{ROOT}/{BODY['id']}")

    assert (answer.status_code, code(answer)) == (404, "invoice.platform_unknown")


def test_its_pdf(client, platform_hub):
    post(client, BODY)

    answer = get(client, f"{ROOT}/{BODY['id']}/pdf")

    assert answer.status_code == 200
    assert answer["Content-Type"] == "application/pdf"
    assert answer.content.startswith(b"%PDF-")
    assert 'filename="ERP-2026-00123.pdf"' in answer["Content-Disposition"]


def test_the_pdf_of_an_invoice_that_never_arrived_is_404(client, platform_hub):
    answer = get(client, f"{ROOT}/{BODY['id']}/pdf")

    assert (answer.status_code, code(answer)) == (404, "invoice.platform_unknown")


def test_without_weasyprint_s_libraries_the_pdf_is_503(client, platform_hub, monkeypatch):
    post(client, BODY)

    def missing():
        raise OSError("cannot load library 'libpango-1.0-0'")

    monkeypatch.setattr("base.pdf._weasyprint", missing)

    answer = get(client, f"{ROOT}/{BODY['id']}/pdf")

    assert (answer.status_code, code(answer)) == (503, "internal.pdf_unavailable")
