"""Guardrail of the record of approvals: what a manager may approve is on it whichever command does it (BASE-F85).

Each app names the commands a manager may approve (``approvals`` in its ``apps.py``), and when somebody whose role lets
them runs one, Employees › Approvals keeps who did it. An ordinary command that does the same action itself for whoever
holds that permission, asking ``ctx.has("<the permission>")``, leaves no row: the till deletes every check with
``sale.order.void`` and opens a new one with its open-price line in it, and a manager's deletes and open prices were
missing. Such a command asks ``base.approval_note.own_right(ctx, "<the manager's command>")`` instead: the same answer,
and the row. In a read it only answers.

Static and fast, like ``tests/test_guardrails_conflict_fields.py``: the permissions of every command any app names
approvable, and each ``.has(...)`` of the Hub's production code that names one of them, as a text or as a module's own
constant (also one imported from another module); proven by made-up offenders first.
"""

import ast
from collections import defaultdict
from collections.abc import Collection

from live.meta import all_live_app_configs
from python_sources import production_sources

from base.approvals import approvable_permissions


def constants(tree: ast.Module) -> dict[str, str]:
    """The names a module binds to a text at its top level."""
    found: dict[str, str] = {}
    for node in tree.body:
        targets = node.targets if isinstance(node, ast.Assign) else [node.target] if isinstance(node, ast.AnnAssign) else []
        value = getattr(node, "value", None)
        if isinstance(value, ast.Constant) and isinstance(value.value, str):
            found.update({target.id: value.value for target in targets if isinstance(target, ast.Name)})
    return found


def said(argument: ast.expr, own: dict[str, str], known: dict[str, set[str]]) -> set[str]:
    """The texts ``argument`` may be: a text, a constant of its module or, imported, of any module that has it."""
    if isinstance(argument, ast.Constant) and isinstance(argument.value, str):
        return {argument.value}
    if isinstance(argument, ast.Name):
        return {own[argument.id]} if argument.id in own else known.get(argument.id, set())
    return set()


def asked_as_is(source: str, permissions: Collection[str], known: dict[str, set[str]] | None = None) -> list[tuple[int, str]]:
    """The line and the permission of each ``.has(...)`` in ``source`` that asks one of ``permissions``."""
    tree = ast.parse(source)
    own = constants(tree)
    found = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and node.func.attr == "has" and node.args:
            found += [(node.lineno, text) for text in said(node.args[0], own, known or {}) if text in permissions]
    return sorted(found)


def test_the_check_catches_a_managers_permission_asked_as_a_text_or_a_constant():
    managers = {"sale.void_sale", "sale.sell_open_price"}
    text = 'def freeze(ctx):\n    if not ctx.has("sale.sell_open_price"):\n        raise Refused()\n'
    own = 'VOID = "sale.void_sale"\n\n\ndef refuse(ctx, order):\n    return ctx.has(VOID) or order.empty\n'
    imported = "from apps.sale.queries.order_voids import VOID_PERMISSION\n\nallowed = context.has(VOID_PERMISSION)\n"

    assert asked_as_is(text, managers) == [(2, "sale.sell_open_price")]
    assert asked_as_is(own, managers) == [(5, "sale.void_sale")]
    assert asked_as_is(imported, managers, {"VOID_PERMISSION": {"sale.void_sale"}}) == [(3, "sale.void_sale")]


def test_the_check_lets_through_other_permissions_and_the_own_right():
    managers = {"sale.void_sale"}
    other = 'if ctx.has("sale.add_sale"):\n    pass\n'
    own_right = 'if not own_right(ctx, "sale.order.void_ordered"):\n    raise refusal("sale.void_sale")\n'
    worked_out = "if ctx.has(op.permission):\n    pass\n"

    assert asked_as_is(other, managers) == []
    assert asked_as_is(own_right, managers) == []
    assert asked_as_is(worked_out, managers) == []


def test_the_permissions_are_those_of_every_app_that_names_an_approvable_command():
    assert {"sale.void_sale", "sale.sell_open_price", "sale.refund_sale", "customer.configure"} <= managers()


def managers() -> frozenset[str]:
    return approvable_permissions(all_live_app_configs())


def test_no_production_code_asks_a_managers_permission_as_it_is():
    sources = list(production_sources())
    known: dict[str, set[str]] = defaultdict(set)
    for _path, source in sources:
        for name, text in constants(ast.parse(source)).items():
            known[name].add(text)
    permissions = managers()

    asked = [f"{path}:{line} {text}" for path, source in sources for line, text in asked_as_is(source, permissions, known)]

    assert asked == []
