"""Free text in WhatsApp's own marks. The assistant writes Markdown; WhatsApp paints ``*bold*``, ``_italic_`` and
``~strikethrough~`` (and its lists, quotes and code as Markdown writes them), but shows ``**bold**`` with its
asterisks."""

import re

_HEADING = re.compile(r"^#{1,6}[ \t]+(.+?)[ \t#]*$", re.MULTILINE)
_BOLD = re.compile(r"\*\*(?=\S)(.+?)(?<=\S)\*\*")
_STRIKETHROUGH = re.compile(r"~~(?=\S)(.+?)(?<=\S)~~")


def whatsapp_text(text: str) -> str:
    """``text`` with Markdown's bold, strikethrough and headings (a heading as a bold line) in WhatsApp's marks."""
    text = _HEADING.sub(lambda heading: f"**{heading.group(1).strip('*')}**", text)
    text = _BOLD.sub(r"*\1*", text)
    return _STRIKETHROUGH.sub(r"~\1~", text)
