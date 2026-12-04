"""What a person does with a refund Redsys has not made (REDSYS-F11): «Retry» asks Redsys for the same refund again, once;
«Mark as returned» records it as done with who and when, asking nothing. The notification centre counts the refunds to
settle: those Redsys refused or did not answer, and those whose ask never went out or never came back. Deciding is of
whoever decides the online payments; the employee only sees them."""

import datetime as dt

import httpx
import pytest
import respx
from django.utils import timezone
from live.context import system_context
from live.errors import Conflict, NotFound, PermissionDenied
from live.models import OutboxEvent
from live.assistant import risk
from live.operations import INTERNAL, get

from apps.flow.queries.catalog import needs_a_person
from apps.redsys.apps import CHANGE_PAYMENT
from apps.redsys.models import Payment, Refund
from apps.redsys.services.refund_sending import send
from base import assistant
from base.tenancy.context import current_alias

from .conftest import HOST, HUB_DB, A, ctx_for, make_payment, make_refund, run, settings_saved
from .redsys_rest import LIVE_DOOR, TEST_DOOR, answering, asked, door

__all__ = ["door"]

pytestmark = HUB_DB

SETTLED = "redsys.refund_settled"
#: Another merchant's key, the one the business saved when it went live.
ANOTHER_KEY = "Mk9m98IfEblmPfrpsawt7BmxObt98Jev"
#: Long enough ago for an ask that never went out, or never came back, to be one to settle.
LONG_AGO = dt.timedelta(minutes=3)


@pytest.fixture(autouse=True)
def details():
    settings_saved()


@pytest.fixture
def manager():
    return ctx_for("hub_manager", actor="marta")


@pytest.fixture
def owed():
    """A payment of 25,50 € charged, 5,00 € of it to give back that Redsys did not answer."""
    payment = make_payment(status=Payment.Status.REFUND_PENDING, sale_id=None)
    return make_refund(payment, status=Refund.Status.FAILED, sent_at=timezone.now() - LONG_AGO)


@pytest.fixture
def committing(django_capture_on_commit_callbacks):
    def run_and_commit(name, data, ctx):
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            return run(name, data, ctx)

    return run_and_commit


def pending(manager) -> int:
    return run("redsys.refund.count_pending", {}, manager).count


# ── The refunds to settle ───────────────────────────────────────────────────────────────────────


def test_a_refund_redsys_refused_or_did_not_answer_is_to_settle(owed, manager):
    assert pending(manager) == 1


@pytest.mark.parametrize("status", [Refund.Status.PENDING, Refund.Status.SENDING])
def test_a_refund_on_its_way_is_not_to_settle_until_its_ask_is_lost(owed, manager, status):
    Refund.objects.filter(pk=owed.pk).update(status=status, sent_at=timezone.now())
    assert pending(manager) == 0
    Refund.objects.filter(pk=owed.pk).update(sent_at=timezone.now() - LONG_AGO)
    assert pending(manager) == 1


def test_a_refund_never_asked_for_long_is_to_settle(owed, manager):
    Refund.objects.filter(pk=owed.pk).update(status=Refund.Status.PENDING, sent_at=None)
    assert pending(manager) == 0
    Refund.objects.filter(pk=owed.pk).update(created_at=timezone.now() - LONG_AGO)
    assert pending(manager) == 1


def test_a_refund_made_is_not_to_settle(owed, manager):
    Refund.objects.filter(pk=owed.pk).update(status=Refund.Status.DONE)
    assert pending(manager) == 0


# ── Retry ───────────────────────────────────────────────────────────────────────────────────────


def test_retry_asks_redsys_for_the_same_refund_once(owed, manager, door, committing):
    answer = committing("redsys.refund.retry", {"id": str(owed.id)}, manager)
    owed.refresh_from_db()
    [call] = door.calls
    assert (asked(call.request)["Ds_Merchant_Order"], asked(call.request)["Ds_Merchant_Amount"]) == ("261200000001", 500)
    assert (owed.status, owed.response_code) == ("done", "0900")
    assert (answer.id, answer.status) == (owed.payment_id, "refund_pending")
    assert Payment.objects.get().status == "partly_refunded"
    assert (pending(manager), owed.resolved_by) == (0, "")


def test_a_refund_just_retried_is_not_to_settle_while_it_is_asked(owed, manager):
    run("redsys.refund.retry", {"id": str(owed.id)}, manager)
    owed.refresh_from_db()
    assert (owed.status, pending(manager)) == ("pending", 0)


@pytest.mark.parametrize("status", [Refund.Status.PENDING, Refund.Status.SENDING])
def test_retry_asks_again_one_whose_ask_was_lost(owed, manager, door, committing, status):
    Refund.objects.filter(pk=owed.pk).update(status=status)
    committing("redsys.refund.retry", {"id": str(owed.id)}, manager)
    assert (door.call_count, Refund.objects.get().status) == (1, "done")


def test_retry_that_redsys_refuses_again_stays_to_settle_with_the_new_code(owed, manager, door, committing):
    door.mock(side_effect=None, return_value=httpx.Response(200, json={"errorCode": "SIS0057"}))
    committing("redsys.refund.retry", {"id": str(owed.id)}, manager)
    owed.refresh_from_db()
    assert (owed.status, owed.response_code, pending(manager)) == ("failed", "SIS0057", 1)


@pytest.mark.parametrize("status", [Refund.Status.DONE, Refund.Status.SENDING])
def test_retry_of_a_refund_made_or_on_its_way_is_refused_and_asks_nothing(owed, manager, door, committing, status):
    Refund.objects.filter(pk=owed.pk).update(status=status, sent_at=timezone.now())
    with pytest.raises(Conflict) as refusal:
        committing("redsys.refund.retry", {"id": str(owed.id)}, manager)
    assert (refusal.value.code, str(refusal.value)) == (SETTLED, "This refund is already settled.")
    assert not door.called


# ── Two refunds of a payment to settle, only one of them made in Redsys's portal ──────────────


@pytest.fixture
def two_owed(owed):
    """``owed``, 5,00 € that Redsys did not answer and that did reach it, and 10,00 € more of the same payment that
    Redsys refused."""
    refused_one = make_refund(owed.payment, amount=1000, status=Refund.Status.FAILED, response_code="SIS0057",
                              sent_at=timezone.now() - LONG_AGO)  # fmt: skip
    return owed, refused_one


def test_retry_asks_redsys_again_only_for_the_refund_it_names(two_owed, manager, door, committing):
    made_in_the_portal, refused_one = two_owed
    answer = committing("redsys.refund.retry", {"id": str(refused_one.id)}, manager)
    [call] = door.calls
    assert asked(call.request)["Ds_Merchant_Amount"] == 1000
    made_in_the_portal.refresh_from_db()
    refused_one.refresh_from_db()
    assert (refused_one.status, made_in_the_portal.status) == ("done", "failed")
    assert (answer.id, Payment.objects.get().status, pending(manager)) == (refused_one.payment_id, "refund_pending", 1)


def test_mark_as_returned_settles_only_the_refund_it_names(two_owed, manager, door):
    made_in_the_portal, refused_one = two_owed
    answer = run("redsys.refund.mark_done", {"id": str(made_in_the_portal.id)}, manager)
    made_in_the_portal.refresh_from_db()
    refused_one.refresh_from_db()
    assert (made_in_the_portal.status, made_in_the_portal.resolved_by, refused_one.status) == ("done", "marta", "failed")
    assert (answer.status, pending(manager), door.called) == ("refund_pending", 1, False)
    done = [event.payload["id"] for event in OutboxEvent.objects.filter(name="redsys.refund.done")]
    assert done == [str(made_in_the_portal.id)]


# ── The payment's environment, not today's settings ─────────────────────────────────────────────


def test_a_refund_asked_after_the_settings_changed_stays_to_settle_and_moves_no_money(owed, manager, on_production):
    """The payment was made in Redsys's test environment; the business has since saved the live one with another key.
    The refund goes to the payment's environment, signed with the key saved now: Redsys refuses its signature."""
    run("redsys.settings.set_key", {"key": ANOTHER_KEY})
    run("redsys.settings.update", {"environment": "live", "merchant_code": "999008882"})
    Refund.objects.filter(pk=owed.pk).update(status=Refund.Status.PENDING, sent_at=None)
    with respx.mock(assert_all_called=False) as redsys:
        test_door = redsys.post(TEST_DOOR).mock(side_effect=answering())
        live_door = redsys.post(LIVE_DOOR).mock(side_effect=answering())
        send(A, owed.id)
    owed.refresh_from_db()
    assert (test_door.call_count, live_door.called) == (1, False)
    assert (owed.status, owed.response_code, pending(manager)) == ("failed", "SIS0042", 1)
    assert Payment.objects.get().status == "refund_pending"


# ── Mark as returned ────────────────────────────────────────────────────────────────────────────


def test_mark_as_returned_records_it_done_with_who_and_when_and_asks_nothing(owed, manager, door, committing):
    answer = committing("redsys.refund.mark_done", {"id": str(owed.id)}, manager)
    owed.refresh_from_db()
    assert (owed.status, owed.resolved_by, owed.resolved_at is not None) == ("done", "marta", True)
    assert (answer.status, Payment.objects.get().status, door.called) == ("partly_refunded", "partly_refunded", False)
    done = [event.payload for event in OutboxEvent.objects.filter(name="redsys.refund.done")]
    assert done == [{"id": str(owed.id), "payment_id": str(owed.payment_id), "amount": 500}]
    assert pending(manager) == 0


def test_what_redsys_answers_after_a_person_marked_it_returned_changes_nothing(owed, manager):
    Refund.objects.filter(pk=owed.pk).update(status=Refund.Status.SENDING)
    run("redsys.refund.mark_done", {"id": str(owed.id)}, manager)
    late = run("redsys.refund.record", {"id": str(owed.id), "code": "", "done": False}, system_context(A))
    assert (late.status, Refund.objects.get().status, Payment.objects.get().status) == ("done", "done", "partly_refunded")
    assert not OutboxEvent.objects.filter(name="redsys.refund.failed").exists()


def test_marked_as_returned_the_whole_amount_the_payment_is_returned(owed, manager):
    Refund.objects.filter(pk=owed.pk).update(amount=2550)
    assert run("redsys.refund.mark_done", {"id": str(owed.id)}, manager).status == "refunded"


def test_mark_as_returned_of_one_already_settled_is_refused(owed, manager):
    run("redsys.refund.mark_done", {"id": str(owed.id)}, manager)
    with pytest.raises(Conflict) as refusal:
        run("redsys.refund.mark_done", {"id": str(owed.id)}, manager)
    assert refusal.value.code == SETTLED
    assert OutboxEvent.objects.filter(name="redsys.refund.done").count() == 1


@pytest.mark.parametrize("name", ["redsys.refund.retry", "redsys.refund.mark_done"])
def test_a_refund_of_no_one_is_not_found(manager, name):
    with pytest.raises(NotFound) as missing:
        run(name, {"id": "0190a4c8-0000-7000-8000-000000000000"}, manager)
    assert (missing.value.code, str(missing.value)) == ("redsys.refund_not_found", "That refund does not exist.")


# ── Who may ─────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("name", ["redsys.refund.retry", "redsys.refund.mark_done", "redsys.refund.count_pending"])
def test_the_employee_neither_decides_nor_counts_the_refunds(owed, name):
    data = {} if name.endswith("count_pending") else {"id": str(owed.id)}
    with pytest.raises(PermissionDenied):
        run(name, data, ctx_for("hub_employee"))
    assert get(name).permission == CHANGE_PAYMENT


@pytest.mark.parametrize("name", ["redsys.refund.request", "redsys.refund.claim", "redsys.refund.record"])
def test_what_only_the_platform_runs_no_role_holds(name):
    op = get(name)
    assert op.permission == "system.redsys" and op.ai_spec() == INTERNAL
    for role in ("hub_owner", "hub_admin", "hub_manager"):
        assert not ctx_for(role).has(op.permission)


@pytest.mark.parametrize("name", ["redsys.refund.retry", "redsys.refund.mark_done"])
def test_retry_and_mark_as_returned_are_of_high_risk_and_no_automation_runs_them(name):
    op = get(name)
    assert risk(op) == "high" and needs_a_person(op)
    assert not assistant.tools.is_tool(op)


def test_counting_is_the_screen_s():
    assert get("redsys.refund.count_pending").ai == INTERNAL


def test_no_refund_operation_is_a_route_of_the_api(client):
    from base.tests.routes import published_routes

    published = {operation for _method, _path, operation in published_routes(client, "redsys.", HOST)}
    assert not {name for name in published if name.startswith("redsys.refund.")}
