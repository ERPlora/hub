"""What the assistant does with the online payments, with the session of whoever talks: it lists them, prints a
receipt and decides an unconfirmed one. Marking one as paid charges the check and issues its fiscal document, so it is
of high risk and its card names the check, the amount and the order. The counter of the bell, one payment's detail and
the document a device prints are the screens' and the cards'."""

import pytest
from live.operations import INTERNAL, get

from apps.redsys.apps import CHANGE_PAYMENT, VIEW_PAYMENT
from base import assistant

PERMISSIONS = {
    "redsys.payment.list": VIEW_PAYMENT,
    "redsys.payment.get": VIEW_PAYMENT,
    "redsys.payment.receipt": VIEW_PAYMENT,
    "redsys.payment.count_to_print": VIEW_PAYMENT,
    "redsys.payment.print_receipt": VIEW_PAYMENT,
    "redsys.payment.mark_paid": CHANGE_PAYMENT,
    "redsys.payment.mark_not_paid": CHANGE_PAYMENT,
}
TOOLS = {"redsys.payment.list": "normal", "redsys.payment.print_receipt": "normal", "redsys.payment.mark_not_paid": "normal"}


@pytest.mark.parametrize(("name", "permission"), PERMISSIONS.items())
def test_each_asks_who_sees_or_who_decides_the_online_payments(name, permission):
    assert get(name).permission == permission


@pytest.mark.parametrize("name", [name for name in PERMISSIONS if name not in {*TOOLS, "redsys.payment.mark_paid"}])
def test_the_screens_reads_are_no_tools(name):
    assert get(name).ai == INTERNAL
    assert not assistant.tools.is_tool(get(name))


@pytest.mark.parametrize(("name", "risk"), TOOLS.items())
def test_the_assistant_lists_prints_and_marks_as_not_paid(name, risk):
    op = get(name)
    assert assistant.tools.is_tool(op)
    assert op.ai.risk == risk


def test_marking_as_paid_is_of_high_risk_and_its_card_names_the_check_the_amount_and_the_order():
    ai = get("redsys.payment.mark_paid").ai
    assert ai["risk"] == "high"
    assert ai["preview"] == {"operation": "redsys.payment.get", "fields": ["title", "amount", "order_number"]}
