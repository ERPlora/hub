"""Configuration (VERIFACTU-F04, F08, F09): going live, back to testing, and the account's photo."""

import datetime as dt

import pytest
from django.utils import timezone, translation
from live.context import system_context
from live.errors import Conflict, PermissionDenied

from apps.invoice.models import Invoice
from apps.verifactu.models.chains import Chain
from apps.verifactu.models.config import Config, OwnCertificate
from apps.verifactu.models.records import WAIT_REASONS, Record
from apps.verifactu.tests.conftest import HUB_DB, A, answering, ctx_for, deliver, run
from apps.verifactu.tests.write_checks import code_of, create, open_production, own_certificate, ticket

pytestmark = [HUB_DB, pytest.mark.usefixtures("certificate_key")]


def test_a_valid_certificate_is_the_route_and_an_expired_one_is_none(issuer):
    assert run("verifactu.config.get").route == "erplora"
    own_certificate()
    assert run("verifactu.config.get").route == "own"
    OwnCertificate.objects.update(expires_at=timezone.now() - dt.timedelta(days=1))
    assert run("verifactu.config.get").route == "erplora"


def test_going_live_is_closed_until_erplora_opens_it_on_the_server(issuer, settings):
    settings.VERIFACTU_PRODUCTION_ENABLED = False
    assert (
        code_of(lambda: run("verifactu.config.go_live"))
        == "verifactu.production_closed"
    )


def test_going_live_through_erplora_needs_the_approved_authorisation(issuer, settings):
    open_production(settings)
    assert (
        code_of(lambda: run("verifactu.config.go_live"))
        == "verifactu.representation_not_approved"
    )
    run(
        "verifactu.config.sync",
        {"version": 1, "representation": {"status": "approved"}},
        system_context(A),
    )
    config = run("verifactu.config.go_live")
    assert config.environment == "production" and config.production_since is not None


def test_going_live_through_erplora_asks_for_no_plan_option(issuer, settings):
    # The condition of the live option is gone. Until the SaaS stops sending it, an older photo still says ``live_paid:
    # false``: it is read by nobody.
    open_production(settings)
    run(
        "verifactu.config.sync",
        {"version": 1, "live_paid": False, "representation": {"status": "approved"}},
        system_context(A),
    )
    assert run("verifactu.config.go_live").environment == "production"


def test_going_live_with_the_own_certificate_needs_no_authorisation(issuer, settings):
    # As the old Hub's an_own_certificate_needs_no_grant_to_go_live: the own route goes live with its
    # valid certificate alone; ERPlora's approval is ERPlora filing for the business.
    open_production(settings)
    own_certificate()
    assert run("verifactu.config.go_live").environment == "production"
    assert Config.objects.get().route == "own"


def test_going_live_with_an_expired_own_certificate_asks_for_the_authorisation(issuer, settings):
    # Expired, it is no certificate: the route of that moment is ERPlora's, which needs its approval.
    open_production(settings)
    own_certificate(days=-1)
    assert code_of(lambda: run("verifactu.config.go_live")) == "verifactu.representation_not_approved"
    assert run("verifactu.config.get").environment == "testing"


@pytest.mark.parametrize("status", ["past_due", "suspended"])
def test_going_live_needs_an_active_business(issuer, settings, status):
    open_production(settings)
    run(
        "verifactu.config.sync",
        {
            "version": 1,
            "hub_status": status,
            "representation": {"status": "approved"},
        },
        system_context(A),
    )
    assert code_of(lambda: run("verifactu.config.go_live")) == "verifactu.hub_not_active"


def test_a_demo_hub_never_goes_live(issuer, settings, monkeypatch):
    # The old Hub's go_live: «a demo cannot» (fiscal.go_live_forbidden), right after a closed server. Whether a hub
    # is a demo is the platform's to say (base.operations.is_demo_hub), never this app's.
    from base import operations as platform

    open_production(settings)
    monkeypatch.setattr(platform, "is_demo_hub", lambda scope: scope == A)
    run(
        "verifactu.config.sync",
        {"version": 1, "representation": {"status": "approved"}},
        system_context(A),
    )
    with pytest.raises(Conflict) as refused:
        run("verifactu.config.go_live")
    assert refused.value.code == "verifactu.go_live_forbidden"
    assert Config.objects.get().environment == "testing"
    assert [reason.code for reason in run("verifactu.config.get").live_blockers] == [
        "go_live_forbidden"
    ]
    with translation.override("es"):
        blockers = run("verifactu.config.get", ctx=ctx_for(language="es")).live_blockers
    assert blockers[0].message.startswith("es un negocio de demostración")


def test_going_live_is_never_open_in_pre(issuer, settings):
    settings.ERPLORA_ENVIRONMENT = "pre"
    open_production(settings)
    run(
        "verifactu.config.sync",
        {"version": 1, "representation": {"status": "approved"}},
        system_context(A),
    )
    assert code_of(lambda: run("verifactu.config.go_live")) == "verifactu.production_closed"


def live_through_erplora() -> None:
    """In production through ERPlora with everything it needs (the approved authorisation, on any plan)."""
    run(
        "verifactu.config.sync",
        {"version": 2, "representation": {"status": "approved"}},
        system_context(A),
    )
    run("verifactu.config.go_live")


def close_the_way(problem: str) -> None:
    """What takes the way to the AEAT away from a business already in production, behind its back."""
    if problem == "representation_not_approved":
        run(
            "verifactu.config.sync",
            {"version": 3, "representation": {"status": "revoked"}},
            system_context(A),
        )
    else:
        OwnCertificate.objects.update(expires_at=timezone.now() - dt.timedelta(days=1))


@pytest.mark.parametrize(
    "problem",
    ["representation_not_approved", "own_certificate_missing"],
)
def test_in_production_without_a_way_to_the_aeat_nothing_new_is_sealed(
    issuer, settings, problem
):
    # In production nothing is charged that can never reach the AEAT. The refusal carries the route's own code and
    # undoes the whole issue.
    open_production(settings)
    if problem == "own_certificate_missing":
        own_certificate()
        run("verifactu.config.go_live")
    else:
        live_through_erplora()
    ticket()
    close_the_way(problem)
    with pytest.raises(Conflict) as refused:
        ticket()
    assert refused.value.code == f"verifactu.{problem}"
    assert str(refused.value).startswith("Nothing was issued")
    assert (Invoice.objects.count(), Record.objects.count()) == (1, 1)
    assert Chain.objects.get(environment="production").sequence == 1


def test_in_testing_a_missing_way_never_refuses_a_sale(issuer):
    Config.objects.create(representation_status="revoked")
    record = Record.objects.get(pk=create(ticket()).record.id)
    assert (record.environment, record.status) == ("testing", "pending")


def test_the_reaction_seals_an_invoice_issued_before_the_way_closed(
    issuer, settings, invoice_does_not_seal
):
    # The old Hub let the relay deliver a chain already open: the document exists, so its record is sealed
    # and waits rather than the document going undeclared.
    open_production(settings)
    live_through_erplora()
    invoice = ticket()
    close_the_way("representation_not_approved")
    result = deliver("invoice.invoice.issued")
    assert (result.already, result.record.invoice_id) == (False, invoice.id)
    assert Record.objects.get().environment == "production"


def test_a_photo_saying_the_live_option_is_unpaid_stops_nothing_in_production(
    issuer, gateway_answers, settings
):
    # ``live_paid`` is no condition. Until the SaaS stops sending it (expand/contract), an older SaaS's photo still says
    # ``false``: new sales are sealed, Settings shows nothing missing and what was sealed goes out. No answer names the
    # retired ``live_option_unpaid``.
    open_production(settings)
    live_through_erplora()
    run("verifactu.config.sync", {"version": 3, "live_paid": False}, system_context(A))
    first = Record.objects.get(pk=create(ticket()).record.id)
    second = Record.objects.get(pk=create(ticket(2000)).record.id)
    assert (first.environment, second.environment, second.sequence) == ("production", "production", 2)
    assert run("verifactu.config.get").route == "erplora"
    gateway_answers.set(answering())
    assert run("verifactu.contingency.process").sent == 2
    config = run("verifactu.config.get")
    assert (config.environment, config.reasons, config.issue_blocker, config.live_blockers) == (
        "production",
        [],
        None,
        [],
    )
    assert "live_option_unpaid" not in WAIT_REASONS


def test_going_live_needs_the_issuer(settings, db):
    open_production(settings)
    assert (
        code_of(lambda: run("verifactu.config.go_live")) == "verifactu.issuer_missing"
    )


def test_back_to_testing_until_the_first_production_record(issuer, settings):
    open_production(settings)
    run(
        "verifactu.config.sync",
        {"version": 1, "representation": {"status": "approved"}},
        system_context(A),
    )
    run("verifactu.config.go_live")
    assert run("verifactu.config.back_to_testing").environment == "testing"
    run("verifactu.config.go_live")
    create(ticket())
    assert (
        code_of(lambda: run("verifactu.config.back_to_testing"))
        == "verifactu.production_has_records"
    )


def test_the_accounts_photo_is_applied_once_per_version(db):
    sync = lambda data: run("verifactu.config.sync", data, system_context(A))  # noqa: E731
    assert sync({"version": 2, "hub_status": "past_due"}).applied is True
    assert sync({"version": 2, "hub_status": "suspended"}).applied is False
    assert sync({"version": 1, "hub_status": "suspended"}).applied is False
    assert Config.objects.get().hub_status == "past_due"


def test_the_photo_brings_the_authorisation_and_the_business_status(db):
    sync = lambda data: run("verifactu.config.sync", data, system_context(A))  # noqa: E731
    approved = {"status": "approved", "updated_at": "2026-10-15T10:00:00Z", "reason": ""}
    # The SaaS still sends ``live_paid`` until the Hub's retirement is out (expand/contract): the photo
    # is applied as ever and the field is neither refused nor written (the retired column keeps its default).
    answer = sync(
        {"version": 7, "live_paid": True, "hub_status": "active", "representation": approved}
    )
    assert (answer.applied, answer.version) == (True, 7)
    config = Config.objects.get()
    assert (
        config.live_paid,
        config.hub_status,
        config.representation_status,
        config.synced_version,
    ) == (False, "active", "approved", 7)
    assert sync({"version": 7, "hub_status": "past_due"}).applied is False
    assert sync({"version": 5, "hub_status": "suspended"}).applied is False
    config.refresh_from_db()
    assert config.hub_status == "active"
    assert sync({"version": 8, "hub_status": "past_due"}).applied is True
    config.refresh_from_db()
    # What the photo leaves out stays as it was.
    assert (config.hub_status, config.representation_status) == ("past_due", "approved")


def test_nobody_but_the_system_receives_the_accounts_photo(db):
    with pytest.raises(PermissionDenied):
        run("verifactu.config.sync", {"version": 1}, ctx_for("hub_owner"))


def test_the_configuration_is_the_owners(db):
    with pytest.raises(PermissionDenied):
        run("verifactu.config.go_live", ctx=ctx_for("hub_manager"))
