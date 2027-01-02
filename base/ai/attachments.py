"""The files the person attaches in the assistant's chat, which a tool can take whole: a copy of a business
(``.blueprint.zip``), or a document or a photo kept in Files.

erplora.com reads images and documents for the model, but the model gets neither their names nor their bytes, and a
file for a tool (``TOOL_TYPES``) is never read there. So each file reaches the gateway with its name (``for_gateway``):
one it reads named before it, one for a tool by its name alone, which the model gives where a tool asks for an attached
file.
"""

#: The types of file a tool takes whole, as the panel attaches them (``toolFiles`` of base/frontend/lib/assistant-hub.ts).
TOOL_TYPES = frozenset({"application/zip"})
#: What the model hears in place of a file for a tool (in English, as its instructions).
FOR_A_TOOL = (
    "[Attachment: «{name}»] A file for a tool, which takes it whole: it is not read here. Give its name, «{name}», "
    "where a tool asks for an attached file."
)
#: What the model hears before a file it reads, whose name the gateway does not give it.
NAMED = "[Attachment: «{name}»] Give its name, «{name}», where a tool asks for an attached file."
#: The parts of a message that carry a file, as the panel attaches them: a photo, or any other file.
FILE_PARTS = frozenset({"image_url", "input_file"})


def _said(part) -> list:
    if not isinstance(part, dict) or part.get("type") not in FILE_PARTS:
        return [part]
    name = part.get("filename") or ""
    if part.get("type") == "input_file" and part.get("mime_type") in TOOL_TYPES:
        return [{"type": "text", "text": FOR_A_TOOL.format(name=name)}]
    if part.get("type") == "image_url":
        # erplora.com takes a photo as its providers do, without the name the panel sends beside it.
        part = {"type": "image_url", "image_url": part.get("image_url")}
    return [{"type": "text", "text": NAMED.format(name=name)}, part] if name else [part]


def for_gateway(messages: list[dict]) -> list[dict]:
    """``messages`` as they go to the gateway: each file named before it, and one for a tool by its name alone."""
    return [
        {**message, "content": [said for part in message["content"] for said in _said(part)]}
        if isinstance(message.get("content"), list)
        else message
        for message in messages
    ]
