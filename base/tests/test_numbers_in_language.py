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


def _raw(value: ast.expr, assigned: dict[str, list[ast.expr]], seen: frozenset[str] = frozenset()) -> bool:
    """Whether ``value`` writes a decimal as Python does. ``assigned`` holds what each local name was given."""
    if isinstance(value, ast.Call):
        # A function answers for what it writes; ``str``, ``format`` and ``normalize`` leave the point.
        inside = [value.func.value] if isinstance(value.func, ast.Attribute) else []
        return _called(value) == "normalize" or (
            _called(value) in {"str", "format"} and any(_raw(part, assigned, seen) for part in [*value.args, *inside])
        )
    if isinstance(value, ast.JoinedStr):
        return any(_raw(part, assigned, seen) for part in value.values if isinstance(part, ast.FormattedValue))
    if isinstance(value, ast.FormattedValue):
        spec = "".join(str(part.value) for part in getattr(value.format_spec, "values", []) if isinstance(part, ast.Constant))
        return spec.endswith("f") or _raw(value.value, assigned, seen)
    if isinstance(value, ast.Attribute):
        return value.attr in decimal_names()
    if isinstance(value, ast.Name) and value.id in assigned:
        return value.id not in seen and any(_raw(given, assigned, seen | {value.id}) for given in assigned[value.id])
    if isinstance(value, ast.Name):
        return value.id in decimal_names()
    if isinstance(value, ast.IfExp):
        return _raw(value.body, assigned, seen) or _raw(value.orelse, assigned, seen)
    return False


def _functions(tree: ast.Module) -> Iterator[ast.AST]:
    return (node for node in ast.walk(tree) if isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef))


def raw_figures(source: str) -> list[int]:
    """The lines of ``source`` that fill a sentence with a decimal written as Python writes it."""
    found = set()
    for function in _functions(ast.parse(source)):
        assigned: dict[str, list[ast.expr]] = {}
        for node in ast.walk(function):
            if isinstance(node, ast.Assign):
                for target in node.targets:
                    if isinstance(target, ast.Name):
                        assigned.setdefault(target.id, []).append(node.value)
        for node in ast.walk(function):
            if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Mod) and isinstance(node.right, ast.Dict):
                found.update(value.lineno for value in node.right.values if _raw(value, assigned))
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
