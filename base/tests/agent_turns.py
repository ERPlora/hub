"""What erplora.com's door of the agent (``fake_gateway``) answers to a turn, as a test scripts it, and what the Hub sent
it; with the catalogue of operations the agent reads, which an image writes when it is built."""

import json

import pytest
from live.operations import registry

TURN = "/internal/agent/turn"
USAGE = "/internal/agent/usage"
QUOTA = {"used": 1, "limit": 1000, "resets_at": "2026-11-01T00:00:00Z", "demo": False}


@pytest.fixture(scope="session")
def written_catalog(tmp_path_factory):
    from base.operations_catalog import write_catalog

    folder = tmp_path_factory.mktemp("catalogue") / "operations"
    write_catalog(folder)
    return folder


@pytest.fixture
def operations_catalog(written_catalog, settings):
    settings.OPERATIONS_CATALOG_DIR = written_catalog
    return written_catalog


def put_to_work(hub, *, app: str = "flow", replies: int = 1000) -> None:
    """The plan of ``hub``, the business at work, includes the agent, which is assigned to ``app``."""
    from apps.agent.models import Assignment
    from control.models.hubs import Hub

    state = Hub.objects.values_list("state", flat=True).get(pk=hub.pk) or {}
    plan = {**(state.get("plan") or {}), "agent_replies_per_month": replies}
    Hub.objects.filter(pk=hub.pk).update(state={**state, "plan": plan})
    Assignment.objects.get_or_create(app=app)


@pytest.fixture(autouse=True)
def agent_at_work(request, in_business_a, written_catalog, settings):
    """Business A has the agent, assigned to Automations: imported by the tests of an app whose work it does."""
    settings.OPERATIONS_CATALOG_DIR = written_catalog
    if in_business_a is not None:
        put_to_work(in_business_a)


@pytest.fixture
def no_agent_pauses(monkeypatch):
    """The agent's door retries at once."""
    from apps.agent import gateway

    monkeypatch.setattr(gateway, "PAUSES", (0, 0))


def calls_tool(tool: str, arguments: dict | str, call_id: str = "call_1", token: str = "token-1") -> dict:
    """The model asks for ``tool`` with ``arguments``."""
    sent = arguments if isinstance(arguments, str) else json.dumps(arguments)
    call = {"type": "function_call", "call_id": call_id, "name": tool, "arguments": sent}
    return {"output": [call], "continuation": token, "quota": QUOTA}


def wants(name: str, data: dict | str, call_id: str = "call_1", token: str = "token-1") -> dict:
    """The model reads or writes through the operation ``name`` with ``data``."""
    op = registry.get(name)
    tool = "write" if op is not None and op.kind == "command" else "read"
    return calls_tool(tool, {"operation": name, "input": data}, call_id, token)


def said(text: str, **also: str) -> dict:
    """The answer, handed over with its tool, and what else the task asks for beside it (``also``)."""
    return calls_tool("answer", {"text": text, **also}, call_id="call_answer", token="token-answer")


def words(text: str) -> dict:
    """A turn that ends in plain words, without the tool."""
    return {"output": [{"type": "message", "content": [{"type": "output_text", "text": text}]}], "continuation": None, "quota": QUOTA}


def together(*turns: dict, text: str = "") -> dict:
    """The calls of ``turns`` in one answer, with ``text`` said before them."""
    calls = [item for turn in turns for item in turn["output"]]
    return {"output": [*(words(text)["output"] if text else []), *calls], "continuation": "token-1", "quota": QUOTA}


def told_operations(seen) -> dict[str, dict]:
    """The operations a request's instructions told the model of, each with its contract."""
    lines = seen.body["instructions"].splitlines()
    return {name: json.loads(contract) for name, _, contract in (line.partition(": ") for line in lines) if "." in name and contract.startswith("{")}


def offered(seen) -> list[str]:
    """The operations a request let the model use."""
    return list(told_operations(seen))


def results(seen) -> dict[str, dict]:
    """What the calls of a request came back with, by their id."""
    return {item["tool_call_id"]: json.loads(item["content"]) for item in seen.body["messages"] if item["role"] == "tool"}


def error_told(seen) -> str:
    """The code of the error the last call of a request came back with."""
    return json.loads(seen.body["messages"][-1]["content"])["error"]["code"]
