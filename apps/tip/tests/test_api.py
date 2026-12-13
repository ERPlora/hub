"""The tips app's routes: each bound to its operation, and recording, adjusting and voiding a tip over HTTP.

Requests go to business A's host with Django's sync test client, which sees the test's transaction in A's own
database.
"""

import datetime as dt

import pytest
from django.test import Client
from django.utils import timezone
from live.ninja import ensure_api_parity
from live.operations import registry

from apps.flow.tests.test_api import get, post
from apps.sale.models.payment_methods import PaymentMethod
from apps.tip.api import router
from base.tests.routes import bound_routes, spa_routes
from config.api import api

from .conftest import CARD, HUB_DB, charge, run

ROUTES = {
    ("GET", "/tip/settings", "tip.settings.get"),
    ("POST", "/tip/settings", "tip.settings.update"),
    ("GET", "/tip/suggestions", "tip.suggestion.get"),
    ("GET", "/tip/tips", "tip.tip.list"),
    ("GET", "/tip/tips/detail", "tip.tip.get"),
    ("POST", "/tip/tips", "tip.tip.add"),
    ("POST", "/tip/tips/update", "tip.tip.update"),
    ("POST", "/tip/tips/void", "tip.tip.void"),
    ("GET", "/tip/report", "tip.report.get"),
    ("GET", "/tip/report/mine", "tip.report.mine"),
    ("POST", "/tip/declarations", "tip.declaration.add"),
    ("GET", "/tip/policy", "tip.policy.get"),
    ("GET", "/tip/policy/preview", "tip.policy.preview"),
    ("GET", "/tip/rules/detail", "tip.rule.get"),
    ("POST", "/tip/rules", "tip.rule.create"),
    ("POST", "/tip/rules/update", "tip.rule.update"),
    ("POST", "/tip/rules/delete", "tip.rule.delete"),
    ("GET", "/tip/pool", "tip.pool.get"),
    ("POST", "/tip/pool/settle", "tip.pool.settle"),
    ("POST", "/tip/pool/reopen", "tip.pool.reopen"),
    ("GET", "/tip/payouts/due", "tip.payout.due"),
    ("POST", "/tip/payouts", "tip.payout.add"),
}
#: Run by the platform only, with no route: its reactions to Sales' events and what goes back with a sale refunded whole,
#: which Sales reads for its refund window.
REACTIONS = {"tip.sale.void", "tip.sale.refund", "tip.sale.returned"}
#: What the assistant's cards and the checks of the writes read to find the sale and the payment method of a new tip, the
#: tip an adjustment or a void takes and the roles of a rule's lines, by the words said.
SAID = {"tip.tip.sale", "tip.tip.method", "tip.tip.find", "tip.rule.role", "tip.rule.roles"}


@pytest.fixture
def employee_client(client, make_user):
    client.force_login(make_user("ana", role="hub_employee"))
    return client


@pytest.fixture
def admin_client(make_user):
    """Its own client: the employee's and the admin's sessions side by side."""
    admin = Client()
    admin.force_login(make_user("boss", role="hub_admin"))
    return admin


def test_every_route_is_bound_to_its_operation():
    assert bound_routes(router) == ROUTES


def test_the_api_keeps_parity():
    assert ensure_api_parity(api) == []


def test_the_spas_route_map_names_every_tips_route():
    assert spa_routes("tip.") == ROUTES


def test_every_operation_but_the_reactions_and_the_reads_of_what_was_said_has_a_route_and_is_open_to_api_keys():
    ops = {name for name in registry if name.startswith("tip.")}
    assert ops - REACTIONS - SAID == {operation for _m, _p, operation in ROUTES}
    assert all(registry[name].expose_api for name in ops - REACTIONS - SAID)
    assert not any(registry[name].expose_api for name in REACTIONS | SAID)


@HUB_DB
def test_a_tip_is_recorded_adjusted_and_voided_over_http(coffee, employee_client, admin_client):
    sale = charge(payments=CARD)
    added = post(employee_client, "/tip/tips", {"sale": sale.number, "method": "card", "amount": 150})
    assert added.status_code == 201, added.content
    tip = added.json()
    assert (tip["sale_number"], tip["amount"], tip["status"]) == (sale.number, 150, "active")
    listed = get(employee_client, "/tip/tips")
    assert [row["id"] for row in listed.json()["rows"]] == []  # an employee sees only their own: nobody served it
    adjusted = post(admin_client, "/tip/tips/update", {"id": tip["id"], "amount": 200, "reason": "typo"})
    assert adjusted.json()["amount"] == 200
    voided = post(admin_client, "/tip/tips/void", {"id": tip["id"], "reason": "wrong sale"})
    assert voided.json()["status"] == "voided"
    assert get(admin_client, "/tip/tips", status="voided").json()["total"] == 1


@HUB_DB
def test_a_refusal_is_the_error_envelope_and_a_bad_payload_a_422_by_field(coffee, employee_client):
    sale = charge(payments=CARD)
    refused = post(employee_client, "/tip/tips", {"sale": sale.number, "method": "cash", "amount": 150})
    assert refused.status_code == 409
    assert refused.json()["error"]["code"] == "tip.cash_register_closed"
    bad = post(employee_client, "/tip/tips", {"sale": sale.number, "method": "card", "amount": 0})
    assert bad.status_code == 422
    assert "amount" in bad.json()["error"]["fields"]


@HUB_DB
def test_the_employee_neither_adjusts_nor_changes_the_settings(employee_client):
    assert post(employee_client, "/tip/settings", {"enabled": True}).status_code == 403
    assert get(employee_client, "/tip/settings").json()["enabled"] is False


@HUB_DB
def test_the_suggestions_of_a_charge_are_read_over_http(employee_client):
    card = PaymentMethod.objects.get(type="card", is_active=True)
    read = get(employee_client, "/tip/suggestions", method_id=str(card.id), total=1000)
    assert read.status_code == 200, read.content
    assert (read.json()["enabled"], read.json()["suggestions"]) == (False, [])


@HUB_DB
def test_the_report_is_read_by_whoever_manages_and_my_tips_by_the_employee(coffee, employee_client, admin_client):
    added = post(admin_client, "/tip/tips", {"sale": charge(payments=CARD).number, "method": "card", "amount": 150})
    assert added.status_code == 201, added.content
    report = get(admin_client, "/tip/report", by="shift")
    assert report.status_code == 200, report.content
    assert (report.json()["by"], report.json()["totals"]["card"]) == ("shift", 150)
    assert get(employee_client, "/tip/report").status_code == 403
    unlinked = get(employee_client, "/tip/report/mine")
    assert (unlinked.status_code, unlinked.json()["error"]["code"]) == (409, "tip.member_not_linked")


@HUB_DB
def test_the_split_is_set_and_previewed_over_http_by_whoever_manages(coffee, employee_client, admin_client):
    run("staff.role.create", {"name": "Waiter"})
    created = post(admin_client, "/tip/rules", {"name": "Floor pool", "roles": [{"role": "Waiter"}]})
    assert created.status_code == 201, created.content
    rule = created.json()
    assert (rule["name"], [line["role_name"] for line in rule["roles"]]) == ("Floor pool", ["Waiter"])
    assert get(admin_client, "/tip/rules/detail", rule="floor pool").json()["id"] == rule["id"]
    assert [found["id"] for found in get(admin_client, "/tip/policy").json()["rules"]] == [rule["id"]]
    renamed = post(admin_client, "/tip/rules/update", {"id": rule["id"], "split_by": "equal"})
    assert renamed.json()["split_by"] == "equal"
    empty = get(admin_client, "/tip/policy/preview")
    assert (empty.status_code, empty.json()["error"]["code"]) == (409, "tip.day_without_tips")
    assert get(employee_client, "/tip/policy").status_code == 403
    assert post(employee_client, "/tip/rules/delete", {"id": rule["id"]}).status_code == 403
    assert post(admin_client, "/tip/rules/delete", {"id": rule["id"]}).json()["id"] == rule["id"]


@HUB_DB
def test_an_employee_without_a_working_day_is_told_so_over_http(employee_client):
    refused = post(employee_client, "/tip/declarations", {"amount": 500})
    assert (refused.status_code, refused.json()["error"]["code"]) == (409, "tip.member_not_linked")
    bad = post(employee_client, "/tip/declarations", {"amount": -5})
    assert (bad.status_code, list(bad.json()["error"]["fields"])) == (422, ["amount"])


@HUB_DB
@pytest.mark.parametrize(
    ("instant", "today"),
    [("2026-12-02T11:00", "2026-12-02"), ("2026-12-02T23:30", "2026-12-03")],
    ids=["noon", "past-midnight-local"],
)
def test_a_day_is_approved_and_its_tips_paid_over_http_by_whoever_manages(
    instant, today, monkeypatch, coffee, employee_client, admin_client
):
    """At 23:30 UTC the business, on Madrid's clock, is already in the next day: the day approved is the business's,
    never the UTC date of the tip's ``created_at``."""
    frozen = dt.datetime.fromisoformat(instant).replace(tzinfo=dt.UTC)
    monkeypatch.setattr(timezone, "now", lambda: frozen)
    added = post(admin_client, "/tip/tips", {"sale": charge(payments=CARD).number, "method": "card", "amount": 150})
    assert added.status_code == 201, added.content
    refused = post(admin_client, "/tip/pool/settle", {"day": today})
    assert (refused.status_code, refused.json()["error"]["code"]) == (409, "tip.no_rules")
    assert get(admin_client, "/tip/pool", day=today).json()["settled"] is False
    assert get(admin_client, "/tip/payouts/due").json() == {"rows": [], "pending": 0}
    over = post(admin_client, "/tip/payouts", {"member_id": "01934f6c-0000-7000-8000-000000000000", "way": "other"})
    assert (over.status_code, over.json()["error"]["code"]) == (409, "tip.member_not_found")
    assert get(employee_client, "/tip/payouts/due").status_code == 403
    assert post(employee_client, "/tip/pool/reopen", {"day": today}).status_code == 403
