"""Guardrail of the hours inside a sentence: a translated sentence says an hour as its reader's language writes it.

The screens write an hour with ``formatTimeOfDay`` and an instant with ``formatDateTime`` (@erplora/ui): «8:00 PM» in
English, «20:00» in Spanish. A sentence the server composed with the hour written by hand (``f"{at:%H:%M}"``,
``at.strftime("%d/%m %H:%M")``) reads «That slot overlaps another one of the same day (20:00–23:30).» under a field
that says «8:30 PM», and in English also puts the day before the month. The same goes for a label «ready to say» and
for the name of a record («Lucía Pérez · Every week · Monday · 10:00» on the assistant's card). Such an hour goes into
a text through ``base.business.time_text`` or ``base.business.moment_text``, never as a format of its own. The hours
a translation carries are judged by ``tests/test_guardrails_clock_in_translations.py``.

Static and fast, like ``tests/test_guardrails_codes_in_sentences.py``: a pure function over source text, proven by
made-up offenders (the positive control), then run over ``base/`` and ``apps/`` outside ``tests/`` and the migrations.
``control/`` is the platform's staff admin, which writes a moment with its zone on purpose («2026-11-17 03:00
Europe/Madrid»): an operator compares businesses on different clocks. It sees the hour a sentence carries as it is written, through a name the same function gives it and
through a function of the Hub that writes it (by its name, wherever it is imported from).
"""

import ast
import re

from python_sources import production_sources

#: A format of ``strftime`` that writes an hour.
HOUR = re.compile(r"%[HI]")


def _writes_an_hour(node: ast.AST) -> bool:
    """``node`` is an hour written by hand: a format spec (``{at:%H:%M}``) or a ``strftime`` with one."""
    if isinstance(node, ast.FormattedValue) and node.format_spec is not None:
        return any(
            isinstance(part, ast.Constant) and HOUR.search(str(part.value)) for part in ast.walk(node.format_spec)
        )
    if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and node.func.attr == "strftime":
        return any(isinstance(arg, ast.Constant) and HOUR.search(str(arg.value)) for arg in node.args)
    return False


def _carries(value: ast.AST, names: set[str], writers: set[str]) -> bool:
    """``value`` holds an hour written by hand, a name given one or a call to a function that writes one."""
    for node in ast.walk(value):
        if _writes_an_hour(node) or (isinstance(node, ast.Name) and node.id in names):
            return True
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id in writers:
            return True
    return False


def writers(source: str) -> set[str]:
    """The functions of ``source`` that return an hour written by hand (``def _short(at): return f"{at:%H:%M}"``)."""
    tree = ast.parse(source)
    return {
        node.name
        for node in tree.body
        if isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef)
        and any(
            isinstance(each, ast.Return) and each.value is not None and _carries(each.value, set(), set())
            for each in ast.walk(node)
        )
    }


def _given_an_hour(scope: ast.AST, writers: set[str]) -> set[str]:
    """The names ``scope`` gives an hour written by hand (``names = ", ".join(f"{a:%H:%M}" for a in clashes)``)."""
    names: set[str] = set()
    for node in ast.walk(scope):
        if isinstance(node, ast.Assign) and _carries(node.value, names, writers):
            names.update(target.id for target in node.targets if isinstance(target, ast.Name))
    return names


def _is_label(key: object) -> bool:
    return isinstance(key, str) and (key == "label" or key.endswith("_label"))


def _sentence_values(scope: ast.AST):
    """Each value put into a text a person reads: by name into a sentence (``sentence % {"name": value}``), as a label
    (``{"time_label": value}``, ``Out(label=value)``) or as a part of the name of a record (``" · ".join(parts)``)."""
    for node in ast.walk(scope):
        if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Mod) and isinstance(node.right, ast.Dict):
            yield from node.right.values
        elif isinstance(node, ast.Dict):
            yield from (value for key, value in zip(node.keys, node.values, strict=True) if _is_label(_constant(key)))
        elif isinstance(node, ast.Call):
            yield from (each.value for each in node.keywords if _is_label(each.arg))
            if _joins_a_name(node):
                yield from node.args


def _constant(node: ast.AST | None) -> object:
    return node.value if isinstance(node, ast.Constant) else None


def _joins_a_name(call: ast.Call) -> bool:
    """``call`` is ``" · ".join(…)``: how the Hub names a record from its parts («Lucía Pérez · Monday · 10:00 AM»)."""
    func = call.func
    return isinstance(func, ast.Attribute) and func.attr == "join" and _constant(func.value) == " · "


def hours_in_sentences(source: str, known: frozenset[str] = frozenset()) -> list[tuple[int, str]]:
    """The line and the text of each value in ``source`` that puts an hour written by hand into a sentence: written
    there, or by one of its own functions or of the ``known`` writers of other modules."""
    tree = ast.parse(source)
    writing = writers(source) | known
    scopes = [node for node in ast.walk(tree) if isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef)] or [tree]
    found = {}
    for scope in scopes:
        names = _given_an_hour(scope, writing)
        for value in _sentence_values(scope):
            if _carries(value, names, writing):
                found[(value.lineno, value.col_offset)] = ast.unparse(value)
    return [(line, text) for (line, _), text in sorted(found.items())]


def test_the_check_catches_an_hour_written_by_hand_into_a_sentence():
    spec = 'said = str(OVERLAPS) % {"start": f"{clash.start_time:%H:%M}", "table": table.label}\n'
    strftime = 'said = _("Due at %(time)s.") % {"time": localtime(cut).strftime("%I:%M %p")}\n'
    named = 'def say(clashes):\n    names = ", ".join(f"{c.number} ({c.start:%H:%M})" for c in clashes)\n'
    named += '    return str(OVERLAP) % {"conflicts": names}\n'
    by_writer = 'def _short(at):\n    return f"{at:%d/%m %H:%M}"\n\ndef say(at, why):\n'
    by_writer += '    return str(BATCH_AT) % {"time": _short(at), "reason": why}\n'
    assert hours_in_sentences(spec) == [(1, "f'{clash.start_time:%H:%M}'")]
    assert hours_in_sentences(strftime) == [(1, "localtime(cut).strftime('%I:%M %p')")]
    assert hours_in_sentences(named) == [(3, "names")]
    assert hours_in_sentences(by_writer) == [(5, "_short(at)")]
    imported = 'from apps.appointment.services.writes import _short\n\nsaid = str(AT) % {"time": _short(at)}\n'
    assert hours_in_sentences(imported, frozenset({"_short"})) == [(3, "_short(at)")]


def test_the_check_catches_an_hour_written_by_hand_into_a_label_or_the_name_of_a_record():
    label = 'said = {"start_date_label": day, "start_time_label": f"{wall:%H:%M}"}\n'
    keyword = 'row = Out(label=f"{block.start:%H:%M}", time=f"{block.start:%H:%M}")\n'
    name = 'def series_label(series):\n    parts = (series.customer_name, f"{series.time:%H:%M}")\n'
    name += '    return " · ".join(str(part) for part in parts if part)\n'
    assert hours_in_sentences(label) == [(1, "f'{wall:%H:%M}'")]
    assert hours_in_sentences(keyword) == [(1, "f'{block.start:%H:%M}'")]
    assert hours_in_sentences(name) == [(3, "(str(part) for part in parts if part)")]


def test_the_check_lets_through_an_hour_said_in_the_readers_language_and_an_hour_kept_as_data():
    said = 'said = str(OVERLAPS) % {"start": time_text(clash.start_time), "when": moment_text(at)}\n'
    data = 'sent = {"time": f"{reservation.time:%H:%M}", "date": f"{day:%Y-%m-%d}"}\n'
    day = 'said = str(CLOSED) % {"day": f"{day:%Y-%m-%d}", "count": f"{count:02d}"}\n'
    labelled = 'said = {"time_label": time_text(at), "time": f"{at:%H:%M}", "label": " · ".join((name, day))}\n'
    lines = 'text = "\\n".join(f"[{at:%Y-%m-%d %H:%M}] {who}" for at, who in turns)\n'
    for source in (said, data, day, labelled, lines):
        assert hours_in_sentences(source) == [], source


def test_no_sentence_of_the_hub_carries_an_hour_written_by_hand():
    sources = [(path, source) for path, source in production_sources() if path.parts[0] != "control"]
    known = frozenset(name for _path, source in sources for name in writers(source))
    offenses = [
        f"{path}:{line}: {text}" for path, source in sources for line, text in hours_in_sentences(source, known)
    ]
    assert offenses == [], (
        "write the hour with base.business.time_text, or the day and the hour with moment_text:\n" + "\n".join(offenses)
    )
