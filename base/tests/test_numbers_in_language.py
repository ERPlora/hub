"""Every message of the server writes its figures in the reader's language: «0,25» in Spanish, never «0.25».

A figure with decimals put raw into a translated sentence keeps Python's point. This reads the code of every app and
of ``base`` for a sentence filled (``str(MESSAGE) % {...}``) with a decimal that did not go through one of the Hub's
writers (``quantity_text``, ``percent_text``, ``money_text``…)."""

import ast
from collections.abc import Iterator
from functools import cache
from pathlib import Path

from django.apps import apps as installed
from django.db.models import DecimalField

HUB = Path(__file__).resolve().parents[2]
WRITE_IT = "write the figure with quantity_text, quantity_with_unit, percent_text or money_text of base.business"


@cache
def decimal_names() -> frozenset[str]:
    """The names of the fields that hold a figure with decimals in the models of the Hub."""
    return frozenset(
        field.name for model in installed.get_models() for field in model._meta.get_fields() if isinstance(field, DecimalField)
    )


def _called(node: ast.Call) -> str:
    return getattr(node.func, "attr", getattr(node.func, "id", ""))


Assigned = dict[str, list[ast.expr]]


def _raw_call(call: ast.Call, assigned: Assigned, seen: frozenset[str]) -> bool:
    """A function answers for what it writes; ``str``, ``format`` and ``normalize`` leave the point."""
    if _called(call) not in {"str", "format"}:
        return _called(call) == "normalize"
    inside = [call.func.value] if isinstance(call.func, ast.Attribute) else []
    return any(_raw(part, assigned, seen) for part in [*call.args, *inside])


def _raw_name(name: str, assigned: Assigned, seen: frozenset[str]) -> bool:
    if name not in assigned:
        return name in decimal_names()
    return name not in seen and any(_raw(given, assigned, seen | {name}) for given in assigned[name])


def _fixed_point(value: ast.FormattedValue) -> bool:
    spec = getattr(value.format_spec, "values", [])
    return "".join(str(part.value) for part in spec if isinstance(part, ast.Constant)).endswith("f")


def _raw(value: ast.expr, assigned: Assigned, seen: frozenset[str] = frozenset()) -> bool:
    """Whether ``value`` writes a decimal as Python does. ``assigned`` holds what each local name was given."""
    raw = False
    match value:
        case ast.Call():
            raw = _raw_call(value, assigned, seen)
        case ast.JoinedStr(values=parts):
            raw = any(_raw(part, assigned, seen) for part in parts)
        case ast.FormattedValue(value=inner):
            raw = _fixed_point(value) or _raw(inner, assigned, seen)
        case ast.Attribute(attr=name):
            raw = name in decimal_names()
        case ast.Name(id=name):
            raw = _raw_name(name, assigned, seen)
        case ast.IfExp(body=body, orelse=other):
            raw = _raw(body, assigned, seen) or _raw(other, assigned, seen)
    return raw


def _assignments(function: ast.AST) -> Assigned:
    """What each local name of ``function`` was given."""
    assigned: Assigned = {}
    for node in ast.walk(function):
        targets = node.targets if isinstance(node, ast.Assign) else []
        for target in targets:
            if isinstance(target, ast.Name):
                assigned.setdefault(target.id, []).append(node.value)
    return assigned


def _filled(function: ast.AST) -> Iterator[ast.expr]:
    """Each value ``function`` puts in a sentence (``SENTENCE % {...}``)."""
    for node in ast.walk(function):
        match node:
            case ast.BinOp(op=ast.Mod(), right=ast.Dict(values=values)):
                yield from values


def raw_figures(source: str) -> list[int]:
    """The lines of ``source`` that fill a sentence with a decimal written as Python writes it."""
    functions = [node for node in ast.walk(ast.parse(source)) if isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef)]
    found = set()
    for function in functions:
        assigned = _assignments(function)
        found |= {value.lineno for value in _filled(function) if _raw(value, assigned)}
    return sorted(found)


def test_it_finds_a_decimal_written_raw_and_none_the_hub_writes():
    planted = '''
def refuse(product, item, unit):
    str(A) % {"quantity": item.quantity}
    str(A) % {"step": f"{increment_of(unit).normalize():f}"}
    str(A) % {"quantity": str(item.quantity)}
    per = f"{product.price_quantity.normalize():f} {product.pricing_unit}"
    said = product.unit if product.unit else per
    str(A) % {"unit": said}
    str(A) % {"quantity": quantity_text(item.quantity), "step": f"{quantity_text(increment_of(unit))} {unit}"}
    str(A) % {"name": product.name, "count": len(item.lines), "limit": money_text(limit, currency)}
    return total % whole
'''
    assert raw_figures(planted) == [3, 4, 5, 8]


def test_no_message_of_the_hub_writes_a_decimal_with_pythons_point():
    found = {}
    for path in sorted([*(HUB / "apps").rglob("*.py"), *(HUB / "base").rglob("*.py")]):
        if {"tests", "migrations", "node_modules"} & set(path.parts):
            continue
        if lines := raw_figures(path.read_text(encoding="utf-8")):
            found[str(path.relative_to(HUB))] = lines
    assert found == {}, WRITE_IT
