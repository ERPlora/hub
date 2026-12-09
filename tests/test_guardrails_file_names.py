"""Guardrail of the names of the files the server hands out: a name carries no fixed word.

With the Hub in Spanish, a person downloaded «customers.csv», «approvals.csv», «attendance-2026-10.csv» and
«menu-qr-bar.png»: the words of the name were written in the code, in English, and never went through translation. A
file is named by words of the catalogue (``pgettext("file name", …)``) and by data: a date, a number, the business's
address. Its extension is no word, nor are the few in ``NEUTRAL``, the same in every language.

Where a name ends up is what is read: the value of a ``"filename"`` key or of a ``filename=`` argument, the name in a
``Content-Disposition`` header, what a function named ``…filename``/``…file_name`` returns, and the text a file is named
from by ``file_name`` and ``qr_file``. A name kept first in a constant of the module or in a variable of its function is
read where it is written.

Static and fast, like ``tests/test_guardrails_money.py``: a pure function over source text, proven by made-up offenders
(the positive control), then run over ``base/``, ``control/`` and ``apps/`` outside ``tests/`` and the migrations. Its
twin over the frontends is ``base/frontend/file-names.test.ts``.
"""

import ast
import re
from collections.abc import Iterable, Iterator
from pathlib import PurePosixPath

from python_sources import HUB_DIR, production_sources

#: The words a file's name may carry in every language, each with why.
NEUTRAL = {
    "erplora": "the brand",
    "qr": "the code's own name, the same in every language",
    "openapi": "the format of the API's document",
    "blueprint": "the format of a business's archive, `.blueprint.zip`, which the Hub reads back by that name",
}
#: The names that keep their words in every language, by the file that writes them, each with why. Only these: another
#: name with fixed words in the same file still fails.
FIXED_NAMES = {
    PurePosixPath("apps/verifactu/queries/authorisation.py"): {
        "anexo-i-otorgamiento-representacion-erplora.pdf": (
            "The AEAT's own form of representation (Anexo I), named in Spanish whatever the language, as the AEAT has it."
        ),
    },
    PurePosixPath("apps/email_inbox/parsing.py"): {
        "part-{}{}": (
            "A file an email brought without a name is named when the mail is read from its mailbox, before any person "
            "and so any language, as mail programs do («noname», «ATT00001»)."
        ),
    },
}
TRANSLATING = frozenset({"_", "gettext", "gettext_lazy", "gettext_noop", "pgettext", "pgettext_lazy", "ngettext"})
#: The functions a file is named from, by the position of the text that names it.
NAMING_CALLS = {"file_name": 0, "qr_file": 2}
NAME_FUNCTION = re.compile(r"(?:^|_)file_?name$", re.IGNORECASE)
HEADER_NAME = re.compile(r'filename="([^"]*)"')
EXTENSION = re.compile(r"\.[A-Za-z0-9]{2,5}$")
WORD = re.compile(r"[^\W\d_]{2,}")
#: What the text of an f-string has in place of each of its values.
VALUE = "{}"


def words(name: str) -> list[str]:
    """The fixed words of the file's name ``name``: without its extension, its values (``{}``) and ``NEUTRAL``."""
    stem = EXTENSION.sub("", name).replace(VALUE, " ")
    return [word for word in WORD.findall(stem) if word.lower() not in NEUTRAL]


def _call_name(node: ast.Call) -> str:
    func = node.func
    return func.id if isinstance(func, ast.Name) else getattr(func, "attr", "")


#: What each name of the code may hold where a file is named: every value it is given there.
Kept = dict[str, list[ast.AST]]


def _texts(node: ast.AST | None, constants: Kept) -> list[str]:
    """The texts ``node`` may give as a name, with ``{}`` for what is not written there; none for a translation."""
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return [node.value]
    if isinstance(node, ast.JoinedStr):
        return _formatted(node, constants)
    if isinstance(node, ast.Name) and node.id in constants:
        # Without the name itself: ``name = name or "…"`` is read once.
        others = {name: values for name, values in constants.items() if name != node.id}
        return [text for value in constants[node.id] for text in _texts(value, others)]
    if isinstance(node, ast.Call) and _call_name(node) == "str" and len(node.args) == 1:
        return _texts(node.args[0], constants)
    return _either_or_joined(node, constants)


def _formatted(node: ast.JoinedStr, constants: Kept) -> list[str]:
    """The texts of an f-string: each name that holds a kept text written out, ``{}`` for any other value."""
    texts = [""]
    for part in node.values:
        if isinstance(part, ast.Constant):
            written = [part.value]
        else:
            written = (_texts(part.value, constants) if isinstance(part.value, ast.Name) else []) or [VALUE]
        texts = [text + more for text in texts for more in written]
    return texts


def _either_or_joined(node: ast.AST | None, constants: Kept) -> list[str]:
    """The texts of a name that is one of two (``a if … else b``, ``a or b``) or two joined (``a + b``)."""
    if isinstance(node, ast.IfExp):
        return _texts(node.body, constants) + _texts(node.orelse, constants)
    if isinstance(node, ast.BoolOp):
        return [text for value in node.values for text in _texts(value, constants)]
    if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Add):
        lefts, rights = _texts(node.left, constants) or [VALUE], _texts(node.right, constants) or [VALUE]
        return [left + right for left in lefts for right in rights]
    return []


def _named(node: ast.AST) -> list[ast.AST]:
    """What ``node`` names a file with, as a sink of a file's name."""
    if isinstance(node, ast.Dict):
        return [value for key, value in zip(node.keys, node.values, strict=True) if isinstance(key, ast.Constant) and key.value == "filename"]
    if isinstance(node, ast.Call):
        given = [keyword.value for keyword in node.keywords if keyword.arg == "filename"]
        position = NAMING_CALLS.get(_call_name(node))
        return given + (node.args[position : position + 1] if position is not None else [])
    if isinstance(node, ast.FunctionDef) and NAME_FUNCTION.search(node.name):
        return [inner.value for inner in ast.walk(node) if isinstance(inner, ast.Return) and inner.value is not None]
    return []


def _in_headers(tree: ast.Module) -> list[tuple[int, str]]:
    """The names written in a ``Content-Disposition`` header: ``attachment; filename="…"``."""
    found = []
    for node in ast.walk(tree):
        texts = _texts(node, {}) if isinstance(node, ast.Constant | ast.JoinedStr) else []
        found += [(node.lineno, name) for text in texts for name in HEADER_NAME.findall(text)]
    return found


def _kept(assignments: Iterable[ast.AST]) -> Kept:
    """What each name is given by ``assignments``: ``name = …``."""
    kept: Kept = {}
    for node in assignments:
        for target in node.targets if isinstance(node, ast.Assign) else []:
            if isinstance(target, ast.Name):
                kept.setdefault(target.id, []).append(node.value)
    return kept


def _sinks(node: ast.AST, constants: Kept) -> Iterator[tuple[ast.AST, Kept]]:
    """Each thing a file is named with under ``node``, with what the names hold there: the module's constants and,
    over them, the variables of the function it is written in."""
    if isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef):
        constants = constants | _kept(ast.walk(node))
    yield from ((named, constants) for named in _named(node))
    for child in ast.iter_child_nodes(node):
        yield from _sinks(child, constants)


def _translated(tree: ast.Module) -> set[int]:
    """The nodes inside a translation: their text is a word of the catalogue, not a name."""
    return {
        id(inner)
        for node in ast.walk(tree)
        if isinstance(node, ast.Call) and _call_name(node) in TRANSLATING
        for inner in ast.walk(node)
    }


def fixed_names(source: str) -> list[tuple[int, str]]:
    """Each name of a file in ``source`` with a fixed word, with its line."""
    tree = ast.parse(source)
    translated = _translated(tree)
    found = [
        (named.lineno, text)
        for named, constants in _sinks(tree, _kept(tree.body))
        if id(named) not in translated
        for text in _texts(named, constants)
    ]
    return sorted({(line, name) for line, name in found + _in_headers(tree) if words(name)})


def fixed_words(source: str) -> list[str]:
    """Each name of a file in ``source`` with a fixed word, as ``<line>: <name>``."""
    return [f"{line}: {name}" for line, name in fixed_names(source)]


def unkept(path: PurePosixPath, source: str) -> list[str]:
    """The names with fixed words that the file ``path`` writes and ``FIXED_NAMES`` does not keep for it."""
    return [name for _line, name in fixed_names(source) if name not in FIXED_NAMES.get(path, {})]


def test_a_name_s_words_are_what_is_left_without_its_extension_its_values_and_the_neutral_words():
    assert words("tips-by-{}-{}.csv") == ["tips", "by"]
    assert words("{}-{}.blueprint.zip") == []
    assert words("erplora-{}-openapi.json") == []
    assert words("{}-2026-10.xlsx") == []
    assert words("qr-menús-{}.png") == ["menús"]


def test_the_check_catches_every_way_a_fixed_word_reaches_a_file_s_name():
    in_a_key = 'def export():\n    return {"filename": "customers.csv", "csv": ""}\n'
    by_a_function = 'def export_filename(day):\n    if day is None:\n        return "attendance.csv"\n    return f"attendance-{day}.csv"\n'
    as_an_argument = 'MODEL = "anexo.pdf"\nkept = Message(filename=MODEL)\nfile = list_files.file_name(f"report-{day}", "csv")\n'
    of_a_qr = 'def get_qr(ctx, data):\n    return qr_file(url, data.format, f"menu-qr-{ctx.scope.key}")\n'
    in_a_header = "response['Content-Disposition'] = f'attachment; filename=\"tips-{day}.csv\"'\n"
    kept_first = 'def export():\n    filename = "approvals.csv"\n    return {"filename": filename, "csv": ""}\n'
    by_a_kept_word = 'def export_filename(day):\n    name = "attendance"\n    return f"{name}-{day}.csv"\n'
    as_text = 'NAME = "products.csv"\ndef export(found):\n    name = found or "list.csv"\n    return {"filename": str(NAME)}, File(filename=name)\n'
    assert fixed_words(in_a_key) == ["2: customers.csv"]
    assert fixed_words(by_a_function) == ["3: attendance.csv", "4: attendance-{}.csv"]
    assert fixed_words(as_an_argument) == ["2: anexo.pdf", "3: report-{}"]
    assert fixed_words(of_a_qr) == ["2: menu-qr-{}"]
    assert fixed_words(in_a_header) == ["1: tips-{}.csv"]
    assert fixed_words(kept_first) == ["3: approvals.csv"]
    assert fixed_words(by_a_kept_word) == ["3: attendance-{}.csv"]
    assert fixed_words(as_text) == ["4: list.csv", "4: products.csv"]


def test_the_check_lets_translated_words_and_data_through():
    translated = (
        'FILE_NAME = pgettext_lazy("file name", "invoices")\n'
        'def _filename(day):\n    return f"{FILE_NAME}-{day:%Y-%m}.xlsx"\n'
        'def export():\n    return {"filename": f"{pgettext(\'file name\', \'customers\')}.csv"}\n'
    )
    data = (
        'def file_name(document):\n    return f"{document.number}.pdf"\n'
        'def answer(found):\n    return {"filename": found.name or "", "other": "notes.csv"}\n'
        "response['Content-Disposition'] = f'inline; filename=\"{number}.pdf\"'\n"
        'file = list_files.file_name(f"{title}-{now.date().isoformat()}", data.format)\n'
        'def named(part):\n    name = part.get_filename()\n    name = name or str(part.number)\n    return {"filename": name}\n'
        'def other():\n    name = "notes.csv"\n    return name\n'
    )
    assert fixed_words(translated) == []
    assert fixed_words(data) == []


def test_no_file_the_server_hands_out_carries_a_fixed_word_in_its_name():
    offenses = [f"{path}: {name}" for path, source in production_sources() for name in unkept(path, source)]
    assert offenses == [], (
        'name the file with words of the catalogue (pgettext("file name", "…")) and data, never with fixed words:\n'
        + "\n".join(offenses)
    )


def test_every_file_kept_with_its_words_still_names_one_with_them_and_says_why():
    stale = [
        f"{path}: {name}"
        for path, kept in FIXED_NAMES.items()
        for name in set(kept) - {found for _line, found in fixed_names((HUB_DIR / path).read_text(encoding="utf-8"))}
    ]
    assert stale == []
    assert all(why.endswith(".") and len(why) > 30 for kept in FIXED_NAMES.values() for why in kept.values())


def test_a_file_kept_with_its_words_keeps_only_the_names_it_says():
    kept = PurePosixPath("apps/email_inbox/parsing.py")
    source = (HUB_DIR / kept).read_text(encoding="utf-8") + '\n\ndef export():\n    return {"filename": "emails.csv"}\n'
    assert unkept(kept, source) == ["emails.csv"]
    assert unkept(kept, (HUB_DIR / kept).read_text(encoding="utf-8")) == []
