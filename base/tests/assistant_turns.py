"""What erplora.com's assistant door (``fake_gateway``) answers to a turn of an automation's «Ask the assistant» step
(FLOW-F38), as a test scripts it, and what the Hub sent it."""

import json

QUOTA = {"used": 1, "limit": 30, "resets_at": "2026-11-01T00:00:00Z", "demo": False}


def said(text: str, **also: str) -> dict:
    """The step's answer, handed over with its tool, and what else its step asks for beside it (``also``)."""
    return wants("answer", {"text": text, **also}, call_id="call_answer", token="token-answer")


def wants(name: str, arguments: dict | str, call_id: str = "call_1", token: str = "token-1") -> dict:
    """The model asks for the tool ``name`` (a dotted operation, or its tool's name) with ``arguments``."""
    sent = arguments if isinstance(arguments, str) else json.dumps(arguments)
    call = {"type": "function_call", "call_id": call_id, "name": name.replace(".", "__"), "arguments": sent}
    return {"output": [call], "continuation": token, "quota": QUOTA}


def offered(seen) -> list[str]:
    """The names of the tools a request offered."""
    return [tool["name"] for tool in seen.body["tools"]]


def error_told(seen) -> str:
    """The code of the error the last tool of a request came back with."""
    return json.loads(seen.body["messages"][-1]["content"])["error"]["code"]
