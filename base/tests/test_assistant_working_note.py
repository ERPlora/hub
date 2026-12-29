"""What the chat's model writes beside the tools it asks for, and what the Hub keeps of it.

Before a read or the card of a change, the model often writes a working note in the English of what it has just read
(«I need the tax category with a 10 % rate.», «The folder exists. I'll save the photo there.»), however the instructions
ask for the person's language. Such a note is not the answer: the round's ``done`` says ``note`` so the panel takes it
out of the bubble, and the message kept in the conversation carries the calls alone. What the model says beside a
dangerous write stays: the person checks that card against it (the close's summary with its open checks,
CASH_REGISTER-F09; the rectifying invoice to be, INVOICE-F08).
"""

import asyncio
import json

import pytest

from base import assistant
from base.roles import APPROVAL, ON
from base.tenancy.tests.business import A, HUB_DB, in_business_a
from base.tests.fake_gateway import gateway
from base.tests.test_api_assistant import frames, post
from base.tests.test_assistant_approval_states import eva, given

__all__ = ["eva", "gateway", "in_business_a"]

ASK = {"role": "user", "content": "Crea dos productos con IVA del 10 %"}
NOTE = "I need the tax category with a 10 % rate."


def plan(approvable: tuple[str, ...] = ()) -> dict:
    """A turn made ready with nothing run nor waiting: the gateway's round alone; ``approvable``, the writes this person
    runs only with a manager's approval."""
    return {
        "messages": [ASK], "append": [], "executed": [], "confirm": None, "pending": [], "tools": [],
        "instructions": "x", "continuation": None, "stop": "", "approvable": list(approvable),
    }


def last_frame(gateway, *calls: dict, approvable: tuple[str, ...] = ()) -> dict:
    """The closing ``done`` of a round in which the model wrote ``NOTE`` and asked for ``calls``."""
    gateway.turn(
        {"type": "text_delta", "text": NOTE}, *calls, {"type": "response", "output": list(calls), "usage": {}, "continuation": "tok"}
    )

    async def collect():
        return [chunk async for chunk in assistant.gateway.turn_frames(A, plan(approvable), no_answer="-")]

    return json.loads(asyncio.run(collect())[-1].decode()[len("data: "):])


def asked(*calls: dict) -> list[dict]:
    return [{"id": c["call_id"], "type": "function", "function": {"name": c["name"], "arguments": c["arguments"]}} for c in calls]


def call(call_id: str, name: str) -> dict:
    return {"type": "function_call", "call_id": call_id, "name": name, "arguments": "{}"}


def test_beside_reads_what_it_wrote_is_a_working_note_the_conversation_does_not_keep(gateway):
    """Reads of the Hub, and a tool the open page offers (no operation of the Hub: the page does it, with no card)."""
    reads = call("r1", "demo__item__list"), call("r2", "base__docs__search"), call("p1", "sheet__line__add")
    done = last_frame(gateway, *reads)
    assert done["note"] is True
    assert done["append"] == [{"role": "assistant", "content": "", "tool_calls": asked(*reads)}]


def test_beside_the_card_of_a_change_what_it_wrote_is_a_working_note_too(gateway):
    calls = call("r1", "demo__item__list"), call("c1", "demo__item__create")
    done = last_frame(gateway, *calls)
    assert done["note"] is True
    assert done["append"] == [{"role": "assistant", "content": "", "tool_calls": asked(*calls)}]


def test_beside_a_dangerous_write_what_it_said_is_kept_for_its_card(gateway):
    calls = call("c1", "demo__item__create"), call("d1", "demo__item__delete")
    done = last_frame(gateway, *calls)
    assert "note" not in done
    assert done["append"] == [{"role": "assistant", "content": NOTE, "tool_calls": asked(*calls)}]


def test_an_answer_that_asks_for_no_tool_is_no_note(gateway):
    done = last_frame(gateway)
    assert "note" not in done
    assert done["append"] == [{"role": "assistant", "content": NOTE}]


def test_beside_a_write_this_person_runs_only_once_approved_what_it_said_is_kept_for_its_card(gateway):
    """BASE-F100: before such a call the model says that its card will ask a manager to approve it."""
    calls = call("r1", "demo__item__list"), call("c1", "demo__item__add_line")
    done = last_frame(gateway, *calls, approvable=("demo.item.add_line",))
    assert "note" not in done
    assert done["append"] == [{"role": "assistant", "content": NOTE, "tool_calls": asked(*calls)}]


@HUB_DB
@pytest.mark.parametrize(("state", "noted"), [(ON, True), (APPROVAL, False)], ids=["may-run-it", "needs-approval"])
def test_whether_the_round_of_a_write_is_a_note_depends_on_whether_this_person_needs_an_approval(
    client, eva, gateway, state, noted
):
    given(eva, state)
    asking = call("c1", "demo__item__add_line")
    gateway.turn(
        {"type": "text_delta", "text": NOTE}, asking, {"type": "response", "output": [asking], "usage": {}, "continuation": "tok"}
    )

    asked_for = {"role": "user", "content": "add a line of 2 coffees to the item Mesa 4"}
    done = frames(post(client, "/assistant/turn", {"messages": [asked_for]}, HTTP_ACCEPT_LANGUAGE="en"))[-1]

    assert done.get("note", False) is noted
    assert done["append"][-1]["content"] == ("" if noted else NOTE)
