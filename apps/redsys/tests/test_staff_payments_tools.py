"""What the assistant does with the online payments, with the session of whoever talks: it lists them, prints a
receipt and decides an unconfirmed one. A person's decision is not taken back (only the bank's confirmation changes it
after), and marking one as paid charges the check and issues its fiscal document: both are of high risk, their card
names the check, the amount and the order, and no automation makes them. The counter of the bell, one payment's detail and
the document a device prints are the screens' and the cards'."""

import pytest
from live.operations import INTERNAL, get

from apps.flow.queries.catalog import needs_a_person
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
TOOLS = {"redsys.payment.list": "normal", "redsys.payment.print_receipt": "normal"}
DECISIONS = ["redsys.payment.mark_paid", "redsys.payment.mark_not_paid"]


@pytest.mark.parametrize(("name", "permission"), PERMISSIONS.items())
def test_each_asks_who_sees_or_who_decides_the_online_payments(name, permission):
    assert get(name).permission == permission


@pytest.mark.parametrize("name", [name for name in PERMISSIONS if name not in {*TOOLS, *DECISIONS}])
def test_the_screens_reads_are_no_tools(name):
    assert get(name).ai == INTERNAL
    assert not assistant.tools.is_tool(get(name))


@pytest.mark.parametrize(("name", "risk"), TOOLS.items())
def test_the_assistant_lists_and_prints(name, risk):
    op = get(name)
    assert assistant.tools.is_tool(op)
    assert op.ai.risk == risk


@pytest.mark.parametrize("name", DECISIONS)
def test_a_decision_is_of_high_risk_its_card_names_the_check_the_amount_and_the_order_and_no_automation_makes_it(name):
    op = get(name)
    assert assistant.tools.is_tool(op)
    assert op.ai["risk"] == "high"
    assert op.ai["preview"] == {"operation": "redsys.payment.get", "fields": ["title", "amount", "order_number"]}
    assert needs_a_person(op)
