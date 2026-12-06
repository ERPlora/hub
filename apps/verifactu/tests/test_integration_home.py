"""VeriFactu on the Home: base's own queries bring VeriFactu's step of «Finish setting up your business» to whoever
configures it (pending until the way to production is ready, done with the authorisation approved by the account's
photo) and its four panels to whoever reads its records, each answered by its own query as that person; the photo
received in hub B re-runs B's checklist and tells A nothing.

base and verifactu run for real: the step and the panels come from VerifactuConfig through base's own queries.
"""

import datetime as dt
import json

import psycopg
import pytest
from django.utils import timezone
from live.context import system_context
from live.live_registry import live_registry
from live.operations import get
from live.outbox import channel_for

from apps.verifactu import certificates
from apps.verifactu.models.config import OwnCertificate
from apps.verifactu.tests.conftest import (
    HUB_DB,
    HUB_DB_COMMITTED,
    A,
    B,
    accepted_by_the_aeat_of_testing,
    b64,
    business_in,
    ctx_for,
    make_p12,
    manual,
    run,
)
from base.schemas.home import SetupStatusIn, WidgetListIn

STEP = "verifactu.sending_route"
PANELS = ["verifactu.pending", "verifactu.contingency", "verifactu.by_status", "verifactu.events"]
WAIT = 1.0
QUIET = 0.3


@pytest.fixture(autouse=True)
def storage(settings):
    """The key that keeps the own certificates, as on a server set up."""
    settings.FISCAL_CERTIFICATE_KEY = certificates.generate_key()


def steps(ctx) -> dict[str, dict]:
    document = get("base.setup.status")(ctx, SetupStatusIn()).model_dump(mode="json")
    return {item["key"]: item for item in document["items"] if item["app"] == "verifactu"}


def panels(ctx) -> dict[str, dict]:
    widgets = get("base.widget.list")(ctx, WidgetListIn()).model_dump(mode="json")["widgets"]
    return {widget["key"]: widget for widget in widgets if widget["app"] == "verifactu"}


def answer(panel: dict, ctx) -> dict:
    """What a declarative panel reads: its operation with its params, as the person (what the SPA's useLive asks)."""
    op = get(panel["operation"])
    return op(ctx, op.input.model_validate(panel["params"])).model_dump(mode="json")


def photo(version: int, status: str, scope=A) -> None:
    """The account's photo with the signed authorisation's state, as the SaaS pushes it."""
    run(
        "verifactu.config.sync",
        {"version": version, "representation": {"status": status}},
        system_context(scope),
    )


def ticket():
    return manual(
        [{"description": "Cut", "quantity": "1", "unit_price": 1000, "tax_rate": "21"}],
        series_code="TICKET",
    )


@HUB_DB
def test_the_owner_has_the_step_pending_until_erplora_may_file_in_production(issuer):
    owner = ctx_for("hub_owner")
    step = steps(owner)[STEP]
    assert {key: step[key] for key in ("state", "level", "required", "actionable", "route", "icon")} == {
        "state": "pending",
        "level": "functional",
        "required": True,
        "actionable": True,
        "route": "/verifactu/config",
        "icon": "ion:shield-checkmark-outline",
    }
    assert step["title"] == "Set up VeriFactu"
    # Under review is not ready yet: only the approval opens ERPlora's way to production.
    photo(1, "submitted")
    assert steps(owner)[STEP]["state"] == "pending"
    photo(2, "approved")
    assert steps(owner)[STEP]["state"] == "done"
    photo(3, "revoked")
    assert steps(owner)[STEP]["state"] == "pending"


@HUB_DB
def test_the_own_certificate_also_completes_the_step(issuer):
    owner = ctx_for("hub_admin")
    assert steps(owner)[STEP]["state"] == "pending"
    # Uploading it and the AEAT's test environment accepting it is all it takes: nothing else to choose.
    run("verifactu.certificate.upload", {"p12_base64": b64(make_p12()), "password": "secret"})
    assert steps(owner)[STEP]["state"] == "pending"
    accepted_by_the_aeat_of_testing()
    assert steps(owner)[STEP]["state"] == "done"
    run("verifactu.certificate.remove")
    assert steps(owner)[STEP]["state"] == "pending"


@HUB_DB
def test_the_step_is_in_spanish_for_a_spanish_reader(issuer):
    step = steps(ctx_for("hub_owner", language="es"))[STEP]
    assert (step["title"], step["description"]) == (
        "Configura VeriFactu",
        "Firma la autorización para que ERPlora envíe tus facturas a la AEAT, o sube el certificado del negocio.",
    )


@HUB_DB
def test_with_erploras_route_closed_the_step_only_asks_for_the_business_certificate(issuer, settings):
    """Where ERPlora does not file on behalf of businesses, VeriFactu → Configuration only offers the business's own
    certificate, and the step says the same, in the reader's language."""
    settings.VERIFACTU_ERPLORA_ROUTE_ENABLED = False
    assert run("verifactu.config.get").erplora_route_available is False

    english = steps(ctx_for("hub_owner"))[STEP]["description"]
    spanish = steps(ctx_for("hub_owner", language="es"))[STEP]["description"]

    assert (english, spanish) == (
        "Upload your business certificate to send your invoices to the AEAT.",
        "Sube el certificado del negocio para enviar tus facturas a la AEAT.",
    )


@HUB_DB
@pytest.mark.parametrize(
    ("switch", "platform_hub"), [(True, None), (False, A.key)], ids=["route open", "ERPlora's own hub"]
)
def test_where_configuration_offers_erploras_route_the_step_still_offers_the_authorisation(
    issuer, settings, switch, platform_hub
):
    settings.VERIFACTU_ERPLORA_ROUTE_ENABLED = switch
    if platform_hub:
        settings.PLATFORM_HUB_SLUG = platform_hub
    assert run("verifactu.config.get").erplora_route_available is True

    assert steps(ctx_for("hub_owner"))[STEP]["description"] == (
        "Sign the authorisation for ERPlora to send your invoices to the AEAT, or upload your business certificate."
    )


@HUB_DB
def test_on_erploras_own_hub_the_step_asks_for_no_authorisation(issuer, settings):
    settings.PLATFORM_HUB_SLUG = A.key
    settings.PLATFORM_ISSUER_TAX_ID = "B12345674"

    english = steps(ctx_for("hub_owner"))[STEP]["description"]
    spanish = steps(ctx_for("hub_owner", language="es"))[STEP]["description"]

    assert (english, spanish) == (
        "ERPlora sends its own invoices to the AEAT with its seal: there is no authorisation to sign.",
        "ERPlora envía sus propias facturas a la AEAT con su sello: no hay ninguna autorización que firmar.",
    )


@HUB_DB
@pytest.mark.parametrize("role", ["hub_manager", "hub_employee"])
def test_whoever_cannot_configure_verifactu_is_not_told_about_the_step(issuer, role):
    # In testing a functional step goes to whoever can do it; the legal level, which reaches everybody, is base's
    # (LEGAL_IN_PRODUCTION) and only where the hub files in production.
    assert STEP not in steps(ctx_for(role))


# ── In production the way to the AEAT is a wall ───────────────────────────────────────────────────────────────────


@pytest.fixture
def opened(settings):
    """The prod deployment opened by ERPlora, with its gateway."""
    settings.ERPLORA_ENVIRONMENT = "prod"
    settings.VERIFACTU_PRODUCTION_ENABLED = True
    settings.VERIFACTU_GATEWAY_URL = "http://saas.internal:8001"
    return settings


def status(ctx) -> dict:
    return get("base.setup.status")(ctx, SetupStatusIn()).model_dump(mode="json")


def wall(ctx) -> tuple:
    """How the person of ``ctx`` is told about the step, and how many walls the strip counts."""
    document = status(ctx)
    step = {item["key"]: item for item in document["items"]}.get(STEP)
    told = (step["level"], step["state"], step["actionable"]) if step else None
    return told, document["blocking_pending"]


def live_by_erplora():
    photo(1, "approved")
    run("verifactu.config.go_live")


def live_by_own_certificate():
    run("verifactu.certificate.upload", {"p12_base64": b64(make_p12()), "password": "secret"})
    accepted_by_the_aeat_of_testing()
    run("verifactu.config.go_live")


@HUB_DB
def test_in_production_with_the_way_ready_the_step_is_done_and_off_the_strip(issuer, opened):
    live_by_erplora()

    assert wall(ctx_for("hub_owner")) == (("legal", "done", True), 0)
    assert wall(ctx_for("hub_employee")) == (None, 0)
    assert run("verifactu.config.get").issue_blocker is None


@HUB_DB
def test_in_production_a_revoked_authorisation_is_a_wall_for_everybody(issuer, opened):
    """Its sales are refused from now on: the Home says so to the owner, and to the person at the till."""
    live_by_erplora()
    photo(2, "revoked")

    assert run("verifactu.config.get").issue_blocker.code == "representation_not_approved"
    assert wall(ctx_for("hub_owner")) == (("legal", "pending", True), 1)
    for role in ("hub_manager", "hub_employee"):
        assert wall(ctx_for(role)) == (("legal", "pending", False), 1)


@HUB_DB
def test_in_production_an_expired_or_removed_own_certificate_is_a_wall(issuer, opened):
    live_by_own_certificate()
    assert wall(ctx_for("hub_owner")) == (("legal", "done", True), 0)

    OwnCertificate.objects.update(expires_at=timezone.now() - dt.timedelta(minutes=1))
    assert run("verifactu.config.get").issue_blocker.code == "own_certificate_missing"
    assert wall(ctx_for("hub_owner")) == (("legal", "pending", True), 1)
    assert wall(ctx_for("hub_employee")) == (("legal", "pending", False), 1)

    run("verifactu.certificate.remove")
    assert wall(ctx_for("hub_owner")) == (("legal", "pending", True), 1)


@HUB_DB
def test_in_testing_a_revoked_authorisation_stops_nothing(issuer):
    """A hub in testing sells without a way, so the step stays functional and off the strip."""
    photo(1, "approved")
    photo(2, "revoked")

    assert run("verifactu.config.get").issue_blocker is None
    assert wall(ctx_for("hub_owner")) == (("functional", "pending", True), 0)
    assert wall(ctx_for("hub_employee")) == (None, 0)


# ── Only for a business in Spain ───────────────────────────────────────────────────────────────────────────────────


@HUB_DB
@pytest.mark.parametrize(("country", "told"), [("PL", False), ("FR", False), ("ES", True), ("", True)])
def test_the_step_is_only_for_a_business_in_spain(issuer, country, told):
    """VeriFactu is Spanish law: a business erplora.com registered in another country is never asked to set it up; one
    without a country (a demo, ERPlora's own hub) is in ERPlora's market, Spain, as the app itself counts it."""
    business_in(country)

    assert (STEP in steps(ctx_for("hub_owner"))) is told


@HUB_DB
@pytest.mark.parametrize(("country", "walled"), [("PL", False), ("ES", True), ("", True)])
def test_in_production_the_wall_is_only_for_a_business_in_spain(issuer, opened, country, walled):
    """A business that went live in Spain and lost its way is walled; registered in another country, VeriFactu seals
    and sends nothing (``outside_spain``), so the Home neither walls its sales nor counts it on the strip."""
    live_by_erplora()
    photo(2, "revoked")
    business_in(country)

    for role, actionable in (("hub_owner", True), ("hub_employee", False)):
        told = (("legal", "pending", actionable), 1) if walled else (None, 0)
        assert wall(ctx_for(role)) == told


@HUB_DB
@pytest.mark.parametrize("role", ["hub_owner", "hub_manager", "hub_employee"])
def test_whoever_reads_the_records_is_offered_the_four_panels(role):
    offered = panels(ctx_for(role))
    assert list(offered) == PANELS
    assert {key: (panel["kind"], panel["component"], panel["default"]) for key, panel in offered.items()} == {
        "verifactu.pending": ("kpi", None, True),
        "verifactu.contingency": ("stat", None, False),
        "verifactu.by_status": ("bar-list", None, False),
        "verifactu.events": (None, "RecentEventsPanel", False),
    }
    # The declarative ones are followed live; the picker groups them under the app's own name.
    assert all(offered[key]["live"] for key in PANELS[:3])
    assert {panel["category"] for panel in offered.values()} == {"VeriFactu"}


@HUB_DB
@pytest.mark.parametrize(("language", "label"), [("en", "In contingency queue"), ("es", "En cola de contingencia")])
def test_the_queue_panel_says_under_its_figure_what_it_counts(language, label):
    # The old module's text under the queue's figure (its module.json, `verifactu.contingency` options.label), in the
    # reader's language.
    queue = panels(ctx_for("hub_employee", language=language))["verifactu.contingency"]
    assert queue["options"] == {"format": "number", "label": label}


@HUB_DB
def test_each_panel_paints_its_figure_from_its_own_query(issuer):
    for _ in range(2):
        ticket()
    employee = ctx_for("hub_employee")
    offered = panels(employee)

    pending = offered["verifactu.pending"]
    assert answer(pending, employee)[pending["map"]["value"]] == 2

    queue = offered["verifactu.contingency"]
    summary = answer(queue, employee)
    assert summary[queue["map"]["value"]] == 2
    assert summary[queue["map"]["severity"]] == "warning"

    by_status = offered["verifactu.by_status"]
    rows = answer(by_status, employee)["rows"]
    bars = {row[by_status["map"]["label"]]: row[by_status["map"]["value"]] for row in rows}
    assert bars["Pending"] == 2 and sum(bars.values()) == 2


@pytest.fixture
def listen(db_dsn):
    sessions = []

    def open_session(scope):
        session = psycopg.connect(db_dsn, autocommit=True)
        sessions.append(session)
        session.execute(f"LISTEN {channel_for(scope)}")
        return session

    yield open_session
    for session in sessions:
        session.close()


def received(session, timeout=WAIT):
    return [(note.channel, json.loads(note.payload)) for note in session.notifies(timeout=timeout)]


@HUB_DB_COMMITTED
def test_the_photo_received_in_hub_b_re_runs_bs_checklist_and_tells_a_nothing(listen, in_business_b):
    on_a, on_b = listen(A), listen(B)
    with in_business_b():
        photo(1, "approved", scope=B)
    notes = received(on_b)
    assert {channel for channel, _ in notes} == {channel_for(B)}
    events = {event for _, payload in notes for event in payload["events"]}
    assert {"base.setup.status", "verifactu.config.get"} <= live_registry.affected(events)
    assert received(on_a, timeout=QUIET) == []
