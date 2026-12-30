"""How the assistant hands over the answer of an «Ask the assistant» step (FLOW-F38): with a tool of its own, whose
``text``, with what its step asks for beside it (``also``), is all the next steps read. What it says around it (what it
did, what it doubts) is never sent to anybody."""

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


def tool(also: dict[str, str] | None) -> dict:
    """The tool of a step that asks for ``also`` beside the answer: each datum by its name, with what to write in it."""
    if not also:
        return ANSWER
    parameters = ANSWER["parameters"]
    more = {name: {"type": "string", "description": description} for name, description in also.items()}
    return {
        **ANSWER,
        "parameters": {
            **parameters,
            "properties": {**parameters["properties"], **more},
            "required": [*parameters["required"], *more],
        },
    }


def given(
    hub: str, answer: once.Answer, *, messages: list[dict], instructions: str, asked_with: dict
) -> dict[str, str] | None:
    """What the step's tool (``asked_with``) hands over in the turn ``answer``, by name, or ``None`` while it asks for
    other tools. An answer in plain words is asked for again with the tool alone, and never leaves the step as it is: with
    no way to have it handed over, the step fails (``once.Failed``)."""
    if any(call["name"] != NAME for call in answer.calls):
        return None
    if not answer.calls and answer.text:
        asked = [*messages, {"role": "assistant", "content": answer.text}, {"role": "user", "content": _AGAIN}]
        answer = once.fill(hub, messages=asked, tool=asked_with, instructions=instructions)
    sent = _handed_over(answer)
    return {name: _text(sent.get(name)) for name in asked_with["parameters"]["properties"]}


def not_run(name: str) -> str:
    """What the assistant hears of its call to ``name`` when no tool of the step has that name."""
    return TOO_EARLY if name == NAME else NOT_OFFERED


def _handed_over(answer: once.Answer) -> dict:
    """The data of the last ``answer`` call of the turn that reads; nothing without one."""
    for call in reversed(answer.calls):
        try:
            sent = json.loads(call["arguments"])
        except ValueError:
            continue
        if isinstance(sent, dict) and isinstance(sent.get("text"), str):
            return sent
    return {}


def _text(value: object) -> str:
    return value.strip() if isinstance(value, str) else ""
