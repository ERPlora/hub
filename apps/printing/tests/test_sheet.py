"""The photo of a WiFi printer's configuration sheet, read by the assistant while the person waits (PRINTING-F27): the
network the printer gives out, its key and its address, for the window's fields. The photo goes with the one tool the
model must answer with, through the same reading as an expense's document, and is kept nowhere; a key the sheet hides,
a printer in client mode or a photo with nothing of it come back as the window says them."""

import base64
import io
import json

import pytest
from PIL import Image

from apps.printing.tests.conftest import HUB_DB, A, run
from base.assistant import once
from base.tests.fake_gateway import signed

pytestmark = [HUB_DB, pytest.mark.usefixtures("no_pauses")]

READ = "printing.printer.read_sheet"
TOOL = "record_printer_sheet"
QUOTA = {"used": 1, "limit": 30, "resets_at": "2027-01-01T00:00:00Z", "demo": False}
ON_ITS_OWN = {"mode": "ap", "ssid": "Printer_8C21", "key": "12345678", "address": "10.10.100.254"}


def photo() -> str:
    buffer = io.BytesIO()
    Image.new("RGB", (60, 80), "white").save(buffer, "JPEG")
    return base64.b64encode(buffer.getvalue()).decode()


def wants(arguments: dict) -> dict:
    call = {"type": "function_call", "call_id": "c1", "name": TOOL, "arguments": json.dumps(arguments)}
    return {"output": [call], "continuation": "t", "quota": QUOTA}


def read(ctx=None) -> dict:
    return run(READ, {"content_base64": photo()}, ctx).model_dump()


def test_the_photo_goes_with_the_one_tool_and_the_sheet_fills_the_fields(gateway):
    gateway.reply(once.PATH, json=wants(ON_ITS_OWN))
    assert read() == {"mode": "ap", "ssid": "Printer_8C21", "password": "12345678", "address": "10.10.100.254", "failure": ""}
    [seen] = gateway.sent(once.PATH)
    assert signed(seen)
    assert (seen.body["hub"], seen.body["tool_choice"], [tool["name"] for tool in seen.body["tools"]]) == (A.key, TOOL, [TOOL])
    [message] = seen.body["messages"]
    assert message["content"][1]["image_url"]["url"].startswith("data:image/webp;base64,")


@pytest.mark.parametrize("key", ["Open", "open", "123******", "  "])
def test_a_network_without_a_key_or_one_the_sheet_hides_leaves_the_password_empty(gateway, key):
    gateway.reply(once.PATH, json=wants({**ON_ITS_OWN, "key": key}))
    assert read()["password"] == ""


def test_a_printer_in_client_mode_says_so_and_nothing_of_the_router_fills_the_fields(gateway):
    gateway.reply(once.PATH, json=wants({"mode": "sta", "ssid": "Bar Pepe", "key": "secret", "address": "192.168.1.40"}))
    assert read() == {"mode": "sta", "ssid": "", "password": "", "address": "", "failure": ""}


@pytest.mark.parametrize(
    "answer",
    [
        wants({"mode": "", "ssid": "", "key": "", "address": ""}),
        wants({"mode": "ap", "ssid": "", "key": "", "address": ""}),
        {"output": [{"type": "message", "content": [{"text": "I cannot read it."}]}], "quota": QUOTA},
        {"output": [{"type": "function_call", "call_id": "c1", "name": TOOL, "arguments": "{cut"}], "quota": QUOTA},
    ],
    ids=["empty", "only-the-mode", "no-call", "cut"],
)
def test_a_photo_with_nothing_of_the_printer_says_so(gateway, answer):
    gateway.reply(once.PATH, json=answer)
    assert read() == {"mode": "", "ssid": "", "password": "", "address": "", "failure": "unreadable"}


@pytest.mark.parametrize(
    ("status", "code", "failure"),
    [
        (429, "assistant.quota_exceeded", "quota"),
        (422, "assistant.provider_rejected", "unreadable"),
        (503, "assistant.unavailable", "unavailable"),
    ],
)
def test_the_assistant_that_does_not_read_it_says_why_as_for_an_expense(gateway, status, code, failure):
    for _try in range(3):
        gateway.reply(once.PATH, status=status, json={"error": {"code": code}})
    assert read()["failure"] == failure


def test_what_is_no_photo_is_never_sent(gateway):
    out = run(READ, {"content_base64": base64.b64encode(b"not a photo").decode()})
    assert (out.failure, gateway.sent(once.PATH)) == ("unreadable", [])


def test_it_keeps_nothing_and_never_logs_the_key(gateway, caplog):
    gateway.reply(once.PATH, json=wants(ON_ITS_OWN))
    with caplog.at_level("DEBUG"):
        read()
    assert "12345678" not in caplog.text
