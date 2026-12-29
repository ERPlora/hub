"""How the assistant hands over the answer of an «Ask the assistant» step (FLOW-F38): with a tool of its own, whose
``text`` is all the next steps read. What it says around it (what it did, what it doubts) is never sent to anybody."""

import json

from live.assistant import error_content

from base.assistant import once

NAME = "answer"
ANSWER = {
    "name": NAME,
    "description": "Gives the answer of this step, once your work is done. The next steps of the automation use its text "
    "or send it as it is, often to a customer.",
    "parameters": {
        "type": "object",
        "properties": {
            "text": {
                "type": "string",
                "description": "Only the text to use or send, word for word: no introduction, no quotation marks and "
                "nothing about what you did, thought or doubt, unless it is what was asked for.",
            }
        },
        "required": ["text"],
    },
}
#: What the instructions of the step say of it.
RULE = f"Give your answer by calling `{NAME}`: nothing you write outside it is read or sent."
#: What the assistant hears when it answers before its other calls are back.
TOO_EARLY = error_content("not_made", f"Not taken: call `{NAME}` alone, once you have what your other tools give.")
#: What it hears of a tool the step does not offer.
NOT_OFFERED = error_content("not_available", "That tool was not offered in this step.")
_AGAIN = f"Give that answer with `{NAME}`."


def given(hub: str, answer: once.Answer, *, messages: list[dict], instructions: str) -> str | None:
    """The step's answer in the turn ``answer``, or ``None`` while it asks for other tools. One written in plain words is
    asked for again with the tool alone; a model that cannot be obliged to call it answers in its words."""
    if any(call["name"] != NAME for call in answer.calls):
        return None
    if answer.calls:
        return _text(answer) or ""
    if not answer.text:
        return ""
    asked = [*messages, {"role": "assistant", "content": answer.text}, {"role": "user", "content": _AGAIN}]
    try:
        again = once.fill(hub, messages=asked, tool=ANSWER, instructions=instructions)
    except once.Failed:
        return answer.text
    return _text(again) or answer.text


def not_run(name: str) -> str:
    """What the assistant hears of its call to ``name`` when no tool of the step has that name."""
    return TOO_EARLY if name == NAME else NOT_OFFERED


def _text(answer: once.Answer) -> str | None:
    """The text of the last ``answer`` call of the turn; ``None`` without one that reads."""
    for call in reversed(answer.calls):
        try:
            sent = json.loads(call["arguments"])
        except ValueError:
            continue
        if isinstance(sent, dict) and isinstance(sent.get("text"), str):
            return sent["text"].strip()
    return None
