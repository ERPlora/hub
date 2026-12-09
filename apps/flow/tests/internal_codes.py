"""What a person must never read from what the server of Automations says (the assistant's card, a refusal): the name an
operation or an event has inside the Hub («task.task.create»), a datum's path («input.by_customer», «secret.SHOP_TOKEN»), the id of a step
(«s4»), a name in snake case («on_behalf_of»), the permission to call another system («http:https://…»), a yes or a no
as it is kept («true») or the internal name of a datum between quotation marks («source»). The server's twin of the
screens' check, ``frontend/__tests__/internal-codes.ts``."""

import re

from live.operations import registry

from apps.flow.queries.catalog import _events_of, action_fields, installed_apps

DOTTED = re.compile(r"(?<![\w.])[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*){2}(?!\w|\.\w)")
DATA_PATH = re.compile(r"(?<![\w.@/-])(?:input|steps)(?:\.[A-Za-z_][A-Za-z0-9_]*)+")
#: A secret named as a path; written between braces it is the way to write one, not a name on view.
SECRET_PATH = re.compile(r"(?<![\w.@/{-])secret\.[A-Za-z_][A-Za-z0-9_]*")
STEP_ID = re.compile(r"(?<![\w.-])s\d+(?!\w)")
SNAKE = re.compile(r"(?<![\w.@/-])[a-z][a-z0-9]*(?:_[a-z0-9]+)+(?![\w@])")
CALL_GRANT = re.compile(r"http:https?://")
YES_NO = re.compile(r"(?<![\w.-])(?:true|false)(?!\w)")
QUOTED = re.compile(r"[«“]([^»”]+)[»”]")


def internal_names() -> tuple[set[str], set[str]]:
    """``(dotted, fields)``: every operation and event of the installed apps, and every datum an operation takes."""
    dotted = set(registry) | set(_events_of(installed_apps()))
    fields = {field["name"] for op in registry.values() for field in action_fields(op)}
    return dotted, fields


def internal_codes_in(text: str) -> list[str]:
    """The internal codes ``text`` shows, each once; none when it is all in words."""
    dotted, fields = internal_names()
    found: list[str] = []

    def dotted_name(match: re.Match) -> str:
        name = match[0]
        if name not in dotted and "_" not in name:
            return name
        found.append(name)
        return " "

    rest = text
    for path in (DATA_PATH, SECRET_PATH):
        rest = path.sub(lambda match: found.append(match[0]) or " ", rest)
    rest = DOTTED.sub(dotted_name, rest)
    for pattern in (STEP_ID, SNAKE, CALL_GRANT, YES_NO):
        found.extend(match[0] for match in pattern.finditer(rest))
    found.extend(f"«{match[1]}»" for match in QUOTED.finditer(text) if match[1] in fields and match[1] not in found)
    return list(dict.fromkeys(found))
