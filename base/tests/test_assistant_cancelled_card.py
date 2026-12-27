"""What the model hears after the person presses «Cancel» on a card (BASE-F97): that they said no to that call alone, the
card is gone, and what the cards before it in the request did stays done.

«Not confirmed by the person» read as a yes that never arrived («the confirmation did not reach the system») or as a
card still waiting («confirm it on the card you got»), with the card already closed on the screen. A bare «nothing was
done» read as a no to the whole request: after a yes to a menu and to its course and a no to the course's choices, the
model said the course had not been added either.
"""

import json

from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.test_services_assistant import ASK, answered, asked, call, items, turn

__all__ = ["in_business_a"]

pytestmark = HUB_DB

NO_TO_THIS_CALL = (
    "The person said no on this call's card, and the card is closed: this call did nothing. What the calls before it did "
    "is done and stays done. Say this was not done because they said no, and do not tell them to confirm it."
)


def heard_after(decision: dict) -> tuple[str, dict]:
    """The outcome of a card to create «Mesa 4» answered with ``decision``, and the error the model hears of it."""
    plan = answered(call("demo.item.create", {"name": "Mesa 4"}), decision=decision)
    assert "Mesa 4" not in items()
    return plan["executed"][0]["outcome"], json.loads(plan["append"][0]["content"])["error"]


def test_a_cancel_is_heard_as_the_persons_no_on_that_calls_card_alone():
    outcome, error = heard_after({"call_id": "c1", "accepted": False})

    assert (outcome, error["code"]) == ("cancelled", "base.assistant_not_confirmed")
    assert error["message"] == NO_TO_THIS_CALL


def test_a_no_after_a_yes_in_one_request_leaves_what_the_yes_did_heard_as_done():
    first = call("demo.item.create", {"name": "Mesa 4"}, "c1")
    done = answered(first, decision={"call_id": "c1", "accepted": True})
    second = call("demo.item.create", {"name": "Mesa 5"}, "c2")
    messages = [*done["messages"], asked(second)]
    drawn = turn(second, messages=messages)

    plan = turn(*drawn["pending"], messages=messages, decision={"call_id": "c2", "accepted": False})

    assert plan["messages"][0] == ASK
    results = [json.loads(message["content"]) for message in plan["messages"] if message["role"] == "tool"]
    assert results[0]["name"] == "Mesa 4"
    assert results[1]["error"]["message"] == NO_TO_THIS_CALL
    assert items() == ["Mesa 4"]
