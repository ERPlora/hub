"""Guardrail of the values inside a sentence: a translated sentence never carries a code or a text the server got in
English.

A sentence in the reader's language with such a value in the middle reads «ERPlora's gateway could not present it
(nif_mismatch: Only ERPlora's own hub presents…)» with the Hub in Spanish. Three kinds of value are never put into one as
they came: a datum that holds a code or somebody's internal text, known by its name (``kind``, ``status``,
``detail``…), the text of a Python exception (``str(error)``), which is always in English, and what another server's
reply carries (``reply.message``, ``reply.code``), which is in its words, not the reader's. The sentence says them
in words of its own, one for each known case and a general one for the rest.

Static and fast, like ``tests/test_guardrails_validation_messages.py``: a pure function over source text, proven by
made-up offenders (the positive control), then run over ``base/``, ``control/`` and ``apps/`` outside ``tests/`` and
the migrations. The screens' own sentences have the same check in ``frontend/__tests__/codes-in-sentences.ts``. Any other
``message`` passes: a refusal of the Hub's says its own in the reader's language, and a sentence that quotes the AEAT or
a mail server names whose words they are.
"""

import ast
import re

from python_sources import production_sources

#: The names of the data that hold a code or an internal text.
CODE = re.compile(r"(?:\w+_)?(?:kind|status|state|detail)|type|error")
#: The name the Hub gives the answer of another server (ERPlora's gateways, erplora.com): what it carries is theirs.
REPLY = "reply"



def _datum(value: ast.AST) -> str | None:
    """The name of the datum ``value`` reads as it is (``row.status``, ``row["status"]``, ``row.get("status")``)."""
    if isinstance(value, ast.BoolOp):
        return _datum(value.values[0])
    if isinstance(value, ast.Name):
        return value.id
    if isinstance(value, ast.Attribute):
        return value.attr
    key = None
    if isinstance(value, ast.Subscript):
        key = value.slice
    elif isinstance(value, ast.Call) and isinstance(value.func, ast.Attribute) and value.func.attr == "get":
        key = value.args[0] if value.args else None
    elif isinstance(value, ast.Call) and isinstance(value.func, ast.Name) and value.func.id == "str" and value.args:
        return _datum(value.args[0])
    return key.value if isinstance(key, ast.Constant) and isinstance(key.value, str) else None


def _of_a_reply(value: ast.AST) -> bool:
    """Whether ``value`` reads what another server's reply says (``reply.message``, ``reply.message or reply.code``)."""
    if isinstance(value, ast.BoolOp):
        return any(_of_a_reply(each) for each in value.values)
    return isinstance(value, ast.Attribute) and isinstance(value.value, ast.Name) and value.value.id == REPLY


def _caught(tree: ast.AST) -> set[str]:
    """The names an ``except … as name`` of ``tree`` gives to an exception."""
    return {node.name for node in ast.walk(tree) if isinstance(node, ast.ExceptHandler) and node.name}


def _said_in_words(tree: ast.AST) -> set[str]:
    """The names ``tree`` gives only a value made by a call (``status = label(row.status)``)."""
    made, as_it_came = set(), set()
    for node in ast.walk(tree):
        if isinstance(node, ast.arg):
            as_it_came.add(node.arg)
        elif isinstance(node, ast.Assign):
            names = {target.id for target in node.targets if isinstance(target, ast.Name)}
            (made if isinstance(node.value, ast.Call) and _datum(node.value) is None else as_it_came).update(names)
    return made - as_it_came


def _sentence_values(tree: ast.AST):
    """Each value put by name into a text (``sentence % {"name": value}``)."""
    for node in ast.walk(tree):
        if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Mod) and isinstance(node.right, ast.Dict):
            yield from node.right.values


def _functions(tree: ast.AST) -> list[ast.AST]:
    return [node for node in ast.walk(tree) if isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef)]


def codes_in_sentences(source: str) -> list[tuple[int, str]]:
    """The line and the text of each value in ``source`` that a sentence carries as it came."""
    tree = ast.parse(source)
    found = {}
    for scope in _functions(tree) or [tree]:
        caught, in_words = _caught(scope), _said_in_words(scope)
        for value in _sentence_values(scope):
            datum = _datum(value)
            of_an_exception = isinstance(value, ast.Call) and datum in caught
            if of_an_exception or _of_a_reply(value) or (
                datum and CODE.fullmatch(datum) and ast.unparse(value) not in in_words
            ):
                found[(value.lineno, value.col_offset)] = ast.unparse(value)
    return [(line, text) for (line, _), text in sorted(found.items())]


def test_the_check_catches_a_code_or_an_internal_text_put_into_a_sentence():
    handed = 'def text(code, detail=""):\n    return str(REASONS[code]) % {"detail": detail}\n'
    read = 'said = str(FINAL) % {"status": booking.status, "name": booking.name}\n'
    by_key = 'said = _("Message (%(what)s)") % {"what": row["last_kind"]}\n'
    by_get = 'said = _("Message (%(what)s)") % {"what": row.get("state") or "—"}\n'
    copied = 'def say(row):\n    status = row.status\n    return _("It is %(status)s") % {"status": status}\n'
    assert codes_in_sentences(handed) == [(2, "detail")]
    assert codes_in_sentences(read) == [(1, "booking.status")]
    assert codes_in_sentences(by_key) == [(1, "row['last_kind']")]
    assert codes_in_sentences(by_get) == [(1, "row.get('state') or '—'")]
    assert codes_in_sentences(copied) == [(3, "status")]


def test_the_check_catches_the_text_of_an_exception_put_into_a_sentence():
    source = (
        "def send(xml):\n    try:\n        validate(xml)\n    except Invalid as problem:\n"
        '        raise Conflict(str(INVALID) % {"why": str(problem)}) from problem\n'
    )
    assert codes_in_sentences(source) == [(5, "str(problem)")]


def test_the_check_catches_the_text_of_another_servers_reply_put_into_a_sentence():
    gateway = 'def ask(reply):\n    return str(UNREACHABLE) % {"detail": reply.message or reply.code}\n'
    meta = 'def connect(reply):\n    return str(REJECTED) % {"reason": reply.message or "—", "code": reply.code}\n'
    assert codes_in_sentences(gateway) == [(2, "reply.message or reply.code")]
    assert codes_in_sentences(meta) == [(2, "reply.message or '—'"), (2, "reply.code")]


def test_the_check_lets_through_what_is_already_said_in_words():
    by_function = 'said = str(FINAL) % {"status": status_label(booking), "at": moment(row.at)}\n'
    by_name = 'def say(row):\n    status = label(row.status)\n    return str(FINAL) % {"status": status}\n'
    refusal = (
        "def add(row):\n    try:\n        write(row)\n    except OperationError as refusal:\n"
        '        return str(ROW) % {"reason": refusal.message}\n'
    )
    label = 'said = str(OFF) % {"app": str(config.verbose_name)}\n'
    no_sentence = 'sent = {"status": row.status, "detail": str(error)}\nrest = number % 2\n'
    for source in (by_function, by_name, refusal, label, no_sentence):
        assert codes_in_sentences(source) == [], source


def test_no_sentence_of_the_hub_carries_a_code_or_an_internal_text():
    offenses = [
        f"{path}:{line}: {text}" for path, source in production_sources() for line, text in codes_in_sentences(source)
    ]
    assert offenses == [], (
        "say it in the reader's language, with a sentence for each known case and a general one for the rest:\n"
        + "\n".join(offenses)
    )
