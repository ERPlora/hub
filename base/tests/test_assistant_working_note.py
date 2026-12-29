"""What the chat's model writes beside the tools it asks for, and what the Hub keeps of it.

Before a read or the card of a change, the model often writes a working note in the English of what it has just read
(«I need the tax category with a 10 % rate.», «The folder exists. I'll save the photo there.»), however the instructions
ask for the person's language. Such a note is not the answer: the round's ``done`` says ``note`` so the panel takes it
out of the bubble, and the message kept in the conversation carries the calls alone. What the model says beside a
dangerous write stays: the person checks that card against it (the close's summary with its open checks,
CASH_REGISTER-F09; the rectifying invoice to be, INVOICE-F08).
"""

import asyncio

from base import assistant
from base.tenancy.tests.business import A
from base.tests.fake_gateway import gateway

__all__ = ["gateway"]

TURN = {"messages": [{"role": "user", "content": "Crea dos productos con IVA del 10 %"}], "tools": [], "instructions": "x", "continuation": None}
NOTE = "I need the tax category with a 10 % rate."


def last_frame(gateway, *calls: dict) -> dict:
    gateway.turn(
        {"type": "text_delta", "text": NOTE}, *calls, {"type": "response", "output": list(calls), "usage": {}, "continuation": "tok"}
    )

    async def collect():
        return [frame async for frame in assistant.gateway.stream_turn(A, **TURN)]

    return asyncio.run(collect())[-1]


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
    gateway.turn({"type": "text_delta", "text": "Tienes 3."}, {"type": "response", "output": [], "usage": {}, "continuation": None})

    async def collect():
        return [frame async for frame in assistant.gateway.stream_turn(A, **TURN)]

    done = asyncio.run(collect())[-1]
    assert "note" not in done
    assert done["append"] == [{"role": "assistant", "content": "Tienes 3."}]
