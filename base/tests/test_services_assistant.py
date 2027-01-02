"""The assistant's operations that wait on erplora.com's gateway (``fake_gateway``): ``base.assistant.usage`` and
``base.assistant.report``.
"""

import json

import pytest
from django.db import connections
from live import assistant as shared
from live.context import OperationContext
from live.errors import OperationError
from live.operations import get

from base import assistant
from base.tenancy.tests.business import HUB_DB, HUB_DB_COMMITTED, A, in_business_a
from base.tests.fake_gateway import gateway
from base.tests.test_assistant_previews import settle  # a dangerous write with its preview

#: The fixtures these tests take from elsewhere.
__all__ = ["gateway", "in_business_a", "settle"]

pytestmark = HUB_DB
MANAGER = frozenset({"base.view_home", "demo.*"})
EMPLOYEE = frozenset({"base.view_home", "demo.view"})
ASK = {"role": "user", "content": "crea el elemento Mesa 4"}


def ctx(permissions=MANAGER, *, actor="ana", language="es"):
    return OperationContext(scope=A, actor=actor, permissions=frozenset(permissions), language=language)


def run(operation_name, permissions=MANAGER, *, actor="ana", **data):
    op = get(operation_name)
    return op(ctx(permissions, actor=actor), op.input.model_validate(data)).model_dump(mode="json")


def call(name, arguments, call_id="c1"):
    return {"call_id": call_id, "name": shared.tool_name(name), "arguments": json.dumps(arguments)}


def asked(*calls):
    """The model's message that asked for ``calls``, as the browser keeps it."""
    return {
        "role": "assistant",
        "content": "",
        "tool_calls": [
            {"id": c["call_id"], "type": "function", "function": {"name": c["name"], "arguments": c["arguments"]}}
            for c in calls
        ],
    }


def waiting(plan) -> list[dict]:
    """The calls that wait, as the model asked for them: without what their card showed (``shown``)."""
    return [{key: value for key, value in call.items() if key != "shown"} for call in plan["pending"]]


def items():
    return [row["name"] for row in run("demo.item.list", EMPLOYEE)["rows"]]


# ── Reads run by themselves ──────────────────────────────────────────────────────────────────────────────────────


# ── A write waits for the person ─────────────────────────────────────────────────────────────────────────────────


# ── What a dangerous write will do, on its card (BASE-F98) ───────────────────────────────────────────────────────


# ── What the person may not do is not done ───────────────────────────────────────────────────────────────────────


# ── A loop is cut ────────────────────────────────────────────────────────────────────────────────────────────────


def answered_rounds(count):
    """The person's request and ``count`` rounds of tools, each already answered."""
    messages = [ASK]
    for at in range(count):
        read = call("demo.item.list", {}, f"r{at}")
        messages += [asked(read), {"role": "tool", "tool_call_id": f"r{at}", "content": "{}"}]
    return messages


# ── The setup ────────────────────────────────────────────────────────────────────────────────────────────────────


# ── The gateway's doors ──────────────────────────────────────────────────────────────────────────────────────────


def test_the_allowance_of_the_month(gateway):
    gateway.reply("/internal/assistant/usage", json={"used": 25, "limit": 30, "resets_at": "2026-11-01T00:00:00Z", "demo": False})
    usage = run("base.assistant.usage", EMPLOYEE)
    assert usage == {"used": 25, "limit": 30, "resets_at": "2026-11-01T00:00:00Z", "demo": False}


def test_an_allowance_that_cannot_be_read_is_an_error_never_a_number(gateway):
    with pytest.raises(OperationError) as caught:
        run("base.assistant.usage", EMPLOYEE)
    assert (caught.value.status, caught.value.code) == (503, "base.assistant_unavailable")


def test_a_report_of_a_bad_answer(gateway):
    gateway.reply("/internal/assistant/report", status=202, json={"sent": True, "duplicate": False})
    answer = run("base.assistant.report", EMPLOYEE, message_id="m1", reason="incorrect", comment="", question="q", answer="a")
    assert answer == {"sent": True, "duplicate": False}


def test_a_report_says_whether_its_answer_came_from_the_web(gateway):
    """hub#870: erplora.com does not mail an answer that may quote pages of the web; the browser says it."""
    gateway.reply("/internal/assistant/report", status=202, json={"sent": True, "duplicate": False})
    run("base.assistant.report", EMPLOYEE, message_id="m1", reason="incorrect", question="q", answer="a", web=True)
    assert gateway.sent("/internal/assistant/report")[0].body["web"] is True


def test_a_report_that_could_not_leave_says_so(gateway):
    gateway.reply("/internal/assistant/report", status=503, json={"error": {"code": "assistant.report_not_sent", "message": "x"}})
    with pytest.raises(OperationError) as caught:
        run("base.assistant.report", EMPLOYEE, message_id="m1", reason="other", answer="a")
    assert (caught.value.status, caught.value.code) == (503, "base.assistant_report_not_sent")


# ── A dangerous write that names no record never runs, whatever the browser answers ──────────────────────────────


# ── The screens the assistant may link are the person's ──────────────────────────────────────────────────────────


# ── What waits on erplora.com holds no transaction meanwhile ──────────────────────────────────────────────────────

GATEWAY_CALLS = [
    ("base.assistant.usage", "/internal/assistant/usage", {"used": 1, "limit": 30, "resets_at": None, "demo": False}, {}),
    (
        "base.assistant.report",
        "/internal/assistant/report",
        {"sent": True, "duplicate": False},
        {"message_id": "m1", "reason": "incorrect", "answer": "a"},
    ),
]


@HUB_DB_COMMITTED
@pytest.mark.parametrize(("operation_name", "path", "answer", "data"), GATEWAY_CALLS)
def test_waiting_for_erplora_com_holds_no_transaction(gateway, monkeypatch, operation_name, path, answer, data):
    """Up to 15 s of waiting inside a transaction would hold the hub's connection (and, on the Free plan, its one
    transaction at a time), so the till would wait too: while the gateway answers, none is open."""
    gateway.reply(path, json=answer)
    seen = []
    post = assistant.gateway._post

    def probe(*args, **kwargs):
        seen.append(any(connection.in_atomic_block for connection in connections.all()))
        return post(*args, **kwargs)

    monkeypatch.setattr(assistant.gateway, "_post", probe)
    run(operation_name, EMPLOYEE, **data)
    assert seen == [False]


