"""What the assistant does with a refund Redsys has not made (REDSYS-F11), with the session of whoever speaks: it asks
Redsys again for it, or settles it as returned once it is made in Redsys's portal. Both move money or say it moved, so
they are of high risk and no automation runs them, and their card names WHICH refund is decided — its amount, the check
and the order, read by ``redsys.refund.get`` — not only its payment, which may have more than one."""

from dataclasses import replace

import pytest
from django.utils import timezone
from live import assistant as shared
from live.errors import NotFound, PermissionDenied
from live.operations import INTERNAL, get

from apps.flow.queries.catalog import needs_a_person
from apps.redsys.apps import CHANGE_PAYMENT, VIEW_PAYMENT
from apps.redsys.models import Payment, Refund
from base import assistant
from base import cards
from base.tenancy.context import use_hub

from .conftest import HUB_DB, A, B, ctx_for, make_payment, make_refund, run, settings_saved

RETRY, MARK_DONE, GET = "redsys.refund.retry", "redsys.refund.mark_done", "redsys.refund.get"
PREVIEWS = {
    RETRY: {"operation": GET, "fields": ["amount", "title", "order_number", "response_code"]},
    MARK_DONE: {"operation": GET, "fields": ["amount", "title", "order_number"]},
}
#: What already scores for other apps' phrases («márcalo», «with card», «print», «paper jam», «dalo por leído»).
CROWDED = ("mark", "card", "print", "paper", "dalo")


@pytest.mark.parametrize("name", [RETRY, MARK_DONE])
def test_deciding_a_refund_is_a_tool_of_high_risk_that_no_automation_runs(name):
    op = get(name)
    assert assistant.tools.is_tool(op)
    assert (op.permission, op.ai["risk"], op.ai["preview"]) == (CHANGE_PAYMENT, "high", PREVIEWS[name])
    assert needs_a_person(op)


def test_retrying_one_that_got_no_answer_warns_the_money_may_go_back_twice():
    told = shared.description(get(RETRY))
    assert "twice" in told and "portal" in told


def test_settling_one_as_returned_says_none_of_the_words_other_apps_phrases_need():
    ai = get(MARK_DONE).ai
    said = " ".join([ai["description"], *ai["asks"]["en"], *ai["asks"]["es"]]).lower()
    assert [word for word in CROWDED if word in said] == []


def test_reading_a_refund_is_the_card_s_and_no_tool():
    op = get(GET)
    assert (op.permission, op.ai, op.expose_api) == (VIEW_PAYMENT, INTERNAL, True)
    assert not assistant.tools.is_tool(op)


@pytest.fixture
def two_owed():
    """A payment of 25,50 € of «Mesa 4» with two refunds left to settle: 10,00 € Redsys refused and 5,00 € it did not
    answer."""
    settings_saved()
    payment = make_payment(status=Payment.Status.REFUND_PENDING)
    asked = {"status": Refund.Status.FAILED, "sent_at": timezone.now()}
    return make_refund(payment, amount=1000, response_code="SIS0057", **asked), make_refund(payment, **asked)


@HUB_DB
def test_a_refund_reads_with_its_amount_its_check_and_its_order(two_owed):
    refused, unanswered = two_owed
    read = run(GET, {"id": str(refused.id)}, ctx_for("hub_employee"))
    assert (read.id, read.payment_id, read.amount, read.title, read.order_number) == (
        refused.id, refused.payment_id, 1000, "Mesa 4", "261200000001",
    )  # fmt: skip
    assert (read.reason, read.status, read.response_code) == ("refunded", "failed", "SIS0057")
    assert run(GET, {"id": str(unanswered.id)}, ctx_for("hub_employee")).response_code == ""


@HUB_DB
def test_a_refund_of_no_one_is_not_read():
    with pytest.raises(NotFound) as missing:
        run(GET, {"id": "0190a4c8-0000-7000-8000-000000000000"}, ctx_for("hub_employee"))
    assert missing.value.code == "redsys.refund_not_found"


@HUB_DB
def test_a_refund_of_another_business_is_neither_read_nor_named_on_a_card_here(hub_b):
    with use_hub(hub_b):
        theirs = make_refund(make_payment(status=Payment.Status.REFUND_PENDING), status=Refund.Status.FAILED)
        assert run(GET, {"id": str(theirs.id)}, ctx_for("hub_employee", scope=B)).id == theirs.id
    with pytest.raises(NotFound) as missing:
        run(GET, {"id": str(theirs.id)}, ctx_for("hub_employee", scope=A))
    assert missing.value.code == "redsys.refund_not_found"
    failure, shown = cards.preview(ctx_for("hub_manager"), get(RETRY), {"id": str(theirs.id)})
    assert shown is None and failure is not None


@HUB_DB
def test_without_seeing_the_online_payments_a_refund_is_not_read(two_owed):
    nobody = replace(ctx_for("hub_employee"), permissions=frozenset({"sale.view_sale"}))
    with pytest.raises(PermissionDenied):
        run(GET, {"id": str(two_owed[0].id)}, nobody)


@HUB_DB
@pytest.mark.parametrize("name", [RETRY, MARK_DONE])
def test_the_card_names_the_refund_decided_and_not_the_other_one_of_its_payment(two_owed, name):
    refused, _unanswered = two_owed
    failure, shown = cards.preview(ctx_for("hub_manager", language="es"), get(name), {"id": str(refused.id)})
    assert failure is None
    said = {field["name"]: field for field in shown}
    # The refund's 10,00 €, painted by the screen in the business's currency: not its payment's 25,50 €.
    assert (said["amount"]["kind"], said["amount"]["value"]) == ("money", 1000)
    assert (said["title"]["value"], said["order_number"]["value"]) == ("Mesa 4", "261200000001")
    assert ("response_code" in said) is (name == RETRY)
