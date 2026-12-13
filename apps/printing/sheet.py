"""The photo of a WiFi printer's configuration sheet, read by the assistant (PRINTING-F27), without the ORM: the network
the printer gives out, its key and its address, for the person to check before «Set up». The photo goes as an expense's
document does (``base.assistant.reading``), with the one tool the model must answer with; nothing of it is kept.
"""

import json
import re

from base.assistant import once, reading

NAME = "record_printer_sheet"
_TEXT = {"type": "string"}

TOOL = {
    "type": "function",
    "name": NAME,
    "description": "Records what a WiFi printer's configuration sheet says of the network the printer gives out. Every "
    "datum may be left empty.",
    "parameters": {
        "type": "object",
        "properties": {
            "mode": {
                "type": "string",
                "enum": ["ap", "sta", ""],
                "description": "The run mode: `ap` when the printer gives out its own network (Run mode: AP), `sta` "
                "when it joins a router's WiFi (Run mode: STA).",
            },
            "ssid": {**_TEXT, "description": "The name of the network the printer gives out (SSID), as printed."},
            "key": {
                **_TEXT,
                "description": "That network's key (Key), as printed; empty when it says Open or hides it with asterisks.",
            },
            "address": {**_TEXT, "description": "The printer's address on its own network (AP IP), as printed."},
        },
    },
}

INSTRUCTIONS = (
    "The attached photo is the configuration sheet a WiFi receipt printer prints. Call record_printer_sheet once with "
    "what it says of the network the printer gives out. Its lines look like «Run mode : AP», «SSID : Printer», «Key : "
    "Open» and «AP IP : 10.10.100.254». A printer in client mode says «WIFI Run Mode : STA», «Router SSID : …» and "
    "«WIFI IP : …», which are the router's and not the printer's: then give only the mode. Copy the network's name, "
    "its key and the address exactly as printed. «Key : Open» means the network has no key: leave the key empty, as "
    "when it is hidden with asterisks («123******»). Leave a datum empty when the sheet does not say it or it cannot be "
    "read: never guess one."
)

#: A key the sheet hides behind asterisks («123******»): it is not the key.
_HIDDEN = re.compile(r"\*{3,}")
NOTHING = {"mode": "", "ssid": "", "password": "", "address": ""}


def read(hub: str, raw: bytes) -> dict:
    """What the sheet in the photo ``raw`` says, asked for business ``hub``, or why it was not read (``failure``)."""
    try:
        part = reading.photo(raw)
    except reading.NotRead as not_read:
        return {**NOTHING, "failure": not_read.failure}
    messages = reading.messages("the printer's configuration sheet", part)
    try:
        answer = once.fill(hub, messages=messages, tool=TOOL, instructions=INSTRUCTIONS)
    except once.Failed as failed:
        return {**NOTHING, "failure": reading.failure_of(failed.code)}
    return _sheet(_said(answer))


def _said(answer: once.Answer) -> dict:
    """The arguments of the call of ``record_printer_sheet`` the answer brings; empty when it brings none whole."""
    call = next((call for call in answer.calls if call.get("name") == NAME), None)
    try:
        said = json.loads(call["arguments"]) if call else {}
    except ValueError:
        return {}
    return said if isinstance(said, dict) else {}


def _sheet(said: dict) -> dict:
    """The fields the sheet fills: none in client mode, whose network is the router's; ``unreadable`` with nothing."""
    mode = said.get("mode") if said.get("mode") in ("ap", "sta") else ""
    if mode == "sta":
        return {**NOTHING, "mode": mode, "failure": ""}
    sheet = {"mode": mode, "ssid": _text(said.get("ssid")), "password": _key(said.get("key")), "address": _text(said.get("address"))}
    if not (sheet["ssid"] or sheet["address"]):
        return {**NOTHING, "failure": "unreadable"}
    return {**sheet, "failure": ""}


def _text(value: object) -> str:
    return value.strip() if isinstance(value, str) else ""


def _key(value: object) -> str:
    key = _text(value)
    return "" if key.lower() == "open" or _HIDDEN.search(key) else key
