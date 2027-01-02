"""A turn of the assistant in which the model asked for one write: the card it draws, or what the person's answer to it
runs."""

import json

from live import assistant as shared


def call(name: str, arguments: dict) -> dict:
    """The write the model asks for, as it waits for its card."""
    return {"call_id": "c1", "name": shared.tool_name(name), "arguments": json.dumps(arguments)}


