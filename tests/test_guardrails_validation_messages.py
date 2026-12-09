"""Guardrail of the validation messages: pydantic's own message of a refused datum never reaches a person.

Pydantic writes its messages in English and names the datum by its code (``price: Input should be a valid integer,
unable to parse string as an integer``), whatever the person's language. The import report showed it so, with the Hub
in Spanish. The server says why a datum is refused through ``live.ninja.field_message``, the message an API route
answers in the person's language, and names the datum as its screens do through ``base.validation_messages``. Reading
the ``msg`` of a pydantic error is how a second road to the screen starts, so no code of the Hub reads it.

Static and fast, like ``tests/test_guardrails_money.py``: a pure function over source text, proven by made-up offenders
(the positive control), then run over ``base/``, ``control/`` and ``apps/`` outside ``tests/`` and the migrations.
"""

import ast
from pathlib import Path, PurePosixPath

HUB_DIR = Path(__file__).resolve().parent.parent
SOURCE_ROOTS = ("base", "control", "apps")
#: The key of a pydantic error that holds its English message.
MESSAGE_KEY = "msg"


def _is_message_key(node: ast.AST) -> bool:
    return isinstance(node, ast.Constant) and node.value == MESSAGE_KEY


def message_reads(source: str) -> list[int]:
    """The line of each read of a pydantic error's English message in ``source``: ``error["msg"]`` or
    ``error.get("msg")``."""
    found = []
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Subscript) and _is_message_key(node.slice):
            found.append(node.lineno)
        elif (
            isinstance(node, ast.Call)
            and isinstance(node.func, ast.Attribute)
            and node.func.attr == "get"
            and node.args
            and _is_message_key(node.args[0])
        ):
            found.append(node.lineno)
    return sorted(found)


def _sources():
    for root in SOURCE_ROOTS:
        for path in sorted((HUB_DIR / root).rglob("*.py")):
            relative = PurePosixPath(path.relative_to(HUB_DIR).as_posix())
            if {"tests", "migrations"} & set(relative.parts):
                continue
            yield relative, path.read_text(encoding="utf-8")


def test_the_check_catches_every_way_of_reading_pydantic_s_own_message():
    by_key = 'fields = {error["loc"][0]: error["msg"] for error in invalid.errors()}\n'
    by_get = "first = invalid.errors()[0]\nreason = first.get('msg', '')\n"
    in_a_sentence = 'problem = f"{where}: {first[\'msg\']}"\n'
    assert message_reads(by_key) == [1]
    assert message_reads(by_get) == [2]
    assert message_reads(in_a_sentence) == [1]


def test_the_check_lets_the_translated_message_and_other_keys_through():
    translated = "from live.ninja import field_message\n\nreason = field_message(invalid.errors()[0])\n"
    other_keys = 'where = error["loc"]\nkind = error.get("type")\nmsg = "a name, not a key"\n'
    assert message_reads(translated) == []
    assert message_reads(other_keys) == []


def test_no_code_of_the_hub_reads_pydantic_s_own_message():
    offenses = [f"{path}:{line}" for path, source in _sources() for line in message_reads(source)]
    assert offenses == [], (
        "say why a datum is refused with live.ninja.field_message, and name it with base.validation_messages:\n"
        + "\n".join(offenses)
    )
