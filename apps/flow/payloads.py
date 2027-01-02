"""What the events of an app send, read from the source of its writes: an event declares no schema, so the data it brings
are the keys of every payload its app's ``services`` (a file or a package) gives ``record_event``. The catalog tells them
for an event that has not happened in the business yet (FLOW-F17), and the tests walk every module with the same reader:
a payload or an event name it cannot follow fails there, so a new way of writing one is taught here."""

import ast
import functools
import importlib
from collections import defaultdict
from collections.abc import Callable, Iterator
from importlib.util import find_spec
from pathlib import Path
from types import ModuleType, SimpleNamespace
from typing import Any

from django.apps import apps

_FUNCTIONS = (ast.FunctionDef, ast.AsyncFunctionDef)
#: A value the editor never offers on its own (``flatten`` of ``frontend/lib/document.ts``: «a list is never offered»),
#: so its key is no datum.
_LISTS = (ast.List, ast.ListComp, ast.Tuple, ast.Set, ast.SetComp)

Read = Callable[[ast.expr | None], set[str]]


class PayloadReader:
    """The keys the payloads of one module's ``record_event`` calls can carry, nested ones included: all of them
    (``keys``) and what each event brings (``brought``).

    It follows what the modules write: a dict literal (and its ``**`` parts), a name assigned in the same function (also
    by tuple, ``|=``, ``[key] =``, ``update`` or ``setdefault``), a parameter (through the callers of its function in the
    module, a ``**`` one by the keywords they pass), a call of a function of the module (what it returns), ``dict(…)``,
    ``a | b``, ``a if … else b`` and a comprehension whose keys are filtered by a known list. Anything else is reported
    in ``unread``. A value under a key is followed when it is a dict literal, a function of the module or a variable that
    holds one of those (assigned, or passed by the callers); any other value (an id, a text, a flag, a method call)
    counts as not a dict.

    The event is its name as written, a constant of the app's ``events`` (``events``, that module), the one a condition
    chooses, a value of a table of the module (``TOLD[step]``, ``_, event = MOVES[step]``) or, in a helper that records
    for several, what each caller passes: a helper is read once per call, with what that call passes, so an event never
    brings what another passes the same helper. Anything else is reported in ``unnamed``.
    """

    def __init__(self, source: str, where: str, events: ModuleType | SimpleNamespace | None = None):
        self.where = where
        self.tree = ast.parse(source)
        self.app_events = events or SimpleNamespace()
        self.functions = {node.name: node for node in self.tree.body if isinstance(node, _FUNCTIONS)}
        self.constants = {
            target.id: node.value
            for node in self.tree.body
            if isinstance(node, ast.Assign)
            for target in node.targets
            if isinstance(target, ast.Name)
        }
        self.parent = {child: node for node in ast.walk(self.tree) for child in ast.iter_child_nodes(node)}
        self.keys: dict[str, set[str]] = defaultdict(set)
        self.brought: dict[str, set[str]] = defaultdict(set)
        self.unread: list[str] = []
        self.unnamed: list[str] = []
        # While one event is read: the call each helper is read with, and which way each condition went.
        self.followed: dict[str, ast.Call] = {}
        self.branches: dict[str, bool] = {}
        sites = [node for node in ast.walk(self.tree) if isinstance(node, ast.Call) and self._called(node) == "record_event"]
        for node in sites:
            for key in self._payload(node):
                self.keys[key].add(self._site(node))
        for node in sites:
            self._read_events(node)
        self.followed, self.branches = {}, {}

    @staticmethod
    def _called(call: ast.Call) -> str | None:
        func = call.func
        return func.id if isinstance(func, ast.Name) else func.attr if isinstance(func, ast.Attribute) else None

    @staticmethod
    def _keyword(call: ast.Call, name: str) -> ast.expr | None:
        return next((keyword.value for keyword in call.keywords if keyword.arg == name), None)

    def _site(self, node: ast.AST) -> str:
        return f"{self.where}:{node.lineno}"

    def _scope(self, node: ast.AST) -> ast.AST:
        while node in self.parent:
            node = self.parent[node]
            if isinstance(node, _FUNCTIONS):
                return node
        return self.tree

    def _payload(self, call: ast.Call) -> set[str]:
        payload = call.args[2] if len(call.args) > 2 else self._keyword(call, "payload")
        return self.read(payload, self._scope(call), self._site(call), frozenset())

    def _unread(self, site: str, expr: ast.AST) -> set[str]:
        entry = f"{site}: {ast.unparse(expr)[:80]}"
        if entry not in self.unread:  # each event is read again after the module's keys
            self.unread.append(entry)
        return set()

    # --- The keys of a payload ---------------------------------------------------------------------------------------

    def read(self, expr: ast.expr | None, scope: ast.AST, site: str, seen: frozenset[str]) -> set[str]:
        if expr is None or (isinstance(expr, ast.Constant) and expr.value is None):
            return set()
        reader = _READERS.get(type(expr))
        return reader(self, expr, scope, site, seen) if reader else self._unread(site, expr)

    def _dict(self, expr: ast.Dict, scope: ast.AST, site: str, seen: frozenset[str]) -> set[str]:
        keys: set[str] = set()
        for key, value in zip(expr.keys, expr.values, strict=True):
            if key is None:
                keys |= self.read(value, scope, site, seen)
            elif isinstance(key, ast.Constant) and isinstance(key.value, str):
                keys |= self._entry(key.value, value, scope, seen)
            else:
                self._unread(site, key)
        return keys

    def _entry(self, key: str, value: ast.expr, scope: ast.AST, seen: frozenset[str]) -> set[str]:
        """``key`` and, when its value is itself a dict, each of its keys below it; nothing for a list."""
        if isinstance(value, _LISTS):
            return set()
        return {key} | {f"{key}.{inner}" for inner in self._nested(value, scope, seen)}

    def _either(self, expr: ast.IfExp, scope: ast.AST, site: str, seen: frozenset[str]) -> set[str]:
        """Both ways of ``a if … else b``; only the one the condition that chose the event took, when one did."""
        taken = self.branches.get(ast.unparse(expr.test))
        if taken is not None:
            return self.read(expr.body if taken else expr.orelse, scope, site, seen)
        return self.read(expr.body, scope, site, seen) | self.read(expr.orelse, scope, site, seen)

    def _merged(self, expr: ast.BinOp, scope: ast.AST, site: str, seen: frozenset[str]) -> set[str]:
        if not isinstance(expr.op, ast.BitOr):
            return self._unread(site, expr)
        return self.read(expr.left, scope, site, seen) | self.read(expr.right, scope, site, seen)

    def _call(self, expr: ast.Call, scope: ast.AST, site: str, seen: frozenset[str]) -> set[str]:
        name = expr.func.id if isinstance(expr.func, ast.Name) else None
        if name == "dict":
            keys = {keyword.arg for keyword in expr.keywords if keyword.arg}
            return keys.union(*(self.read(arg, scope, site, seen) for arg in expr.args))
        if name in self.functions:
            return self._returned(self.functions[name], site, seen)
        return self._unread(site, expr)

    def _nested(self, value: ast.expr, scope: ast.AST, seen: frozenset[str]) -> set[str]:
        """The keys of a value that is itself a dict (``flatten`` offers each of them); none for a value that is not one
        (an id, a number, a text)."""
        if isinstance(value, ast.Dict):
            return self.read(value, scope, self._site(value), seen)
        if isinstance(value, ast.Call) and isinstance(value.func, ast.Name) and value.func.id in self.functions:
            function = self.functions[value.func.id]
            if function.name in seen:
                return set()
            returns = [node.value for node in ast.walk(function) if isinstance(node, ast.Return)]
            return set().union(*(self._nested(found, function, seen | {function.name}) for found in returns if found))
        if isinstance(value, ast.Name):
            return self._nested_name(value.id, scope, seen)
        return set()

    def _nested_name(self, name: str, scope: ast.AST, seen: frozenset[str]) -> set[str]:
        """A variable that may hold a dict: what it is assigned in the function or, as a parameter, what the callers
        pass; none for anything else (a flag, an id)."""
        assigned = [
            node.value
            for node in ast.walk(scope)
            if isinstance(node, (ast.Assign, ast.AnnAssign))
            and node.value is not None
            and any(
                isinstance(target, ast.Name) and target.id == name
                for target in (node.targets if isinstance(node, ast.Assign) else [node.target])
            )
        ]
        if assigned:
            return set().union(*(self._nested(value, scope, seen) for value in assigned))
        if not isinstance(scope, _FUNCTIONS) or scope.name in seen:
            return set()
        positional, named = self._parameters(scope)
        if name not in named:
            return set()
        keys: set[str] = set()
        for call in self._callers(scope.name):
            passed = self._argument(call, positional, name)
            if passed is not None:
                keys |= self._nested(passed, self._scope(call), seen | {scope.name})
        return keys

    def _callers(self, function: str) -> list[ast.Call]:
        """The calls of ``function`` in the module; only the one an event is read with, while it is."""
        return [self.followed[function]] if function in self.followed else self._all_callers(function)

    def _all_callers(self, function: str) -> list[ast.Call]:
        return [
            node
            for node in ast.walk(self.tree)
            if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == function
        ]

    @staticmethod
    def _parameters(function: ast.AST) -> tuple[list[str], set[str]]:
        """``(positional names, every name)`` of a function's parameters."""
        arguments = function.args
        positional = [arg.arg for arg in (*arguments.posonlyargs, *arguments.args)]
        return positional, {*positional, *(arg.arg for arg in arguments.kwonlyargs)}

    def _argument(self, call: ast.Call, positional: list[str], name: str) -> ast.expr | None:
        """What ``call`` passes as the parameter ``name``, by position or by keyword."""
        index = positional.index(name) if name in positional else None
        return call.args[index] if index is not None and index < len(call.args) else self._keyword(call, name)

    def _returned(self, function: ast.AST, site: str, seen: frozenset[str]) -> set[str]:
        if function.name in seen:
            return set()
        found = [node.value for node in ast.walk(function) if isinstance(node, ast.Return) and node.value]
        return set().union(*(self.read(value, function, site, seen | {function.name}) for value in found))

    def _name(self, expr: ast.Name, scope: ast.AST, site: str, seen: frozenset[str]) -> set[str]:
        name = expr.id
        keys, assigned = self._assigned(name, scope, site, seen)
        if assigned:
            return keys
        if isinstance(scope, _FUNCTIONS):
            passed = self._passed(scope, name, site, seen)
            if passed is not None:
                return keys | passed
        return keys | self._unread(site, ast.Name(name))

    def _assigned(self, name: str, scope: ast.AST, site: str, seen: frozenset[str]) -> tuple[set[str], bool]:
        """``(the keys the function gives the variable name, whether it assigns it whole)``."""

        def read(value: ast.expr | None) -> set[str]:
            return self.read(value, scope, site, seen)

        keys: set[str] = set()
        assigned = False
        for node in ast.walk(scope):
            found, whole = self._keys_given(node, name, read, site)
            keys |= found
            assigned = assigned or whole
        return keys, assigned

    def _keys_given(self, node: ast.AST, name: str, read: Read, site: str) -> tuple[set[str], bool]:
        """What the statement or call ``node`` gives the variable ``name``, and whether it assigns it whole."""
        if isinstance(node, ast.Assign):
            return self._assign(node, name, read, site)
        if isinstance(node, ast.AnnAssign) and isinstance(node.target, ast.Name) and node.target.id == name and node.value:
            return read(node.value), True
        if isinstance(node, ast.AugAssign) and isinstance(node.target, ast.Name) and node.target.id == name:
            return read(node.value), False
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and isinstance(node.func.value, ast.Name):
            return (self._method(node, read) if node.func.value.id == name else set()), False
        return set(), False

    def _assign(self, node: ast.Assign, name: str, read: Read, site: str) -> tuple[set[str], bool]:
        keys: set[str] = set()
        assigned = False
        for target in node.targets:
            if isinstance(target, ast.Name) and target.id == name:
                assigned = True
                keys |= read(node.value)
            elif isinstance(target, ast.Tuple) and isinstance(node.value, ast.Tuple):
                pairs = zip(target.elts, node.value.elts, strict=True)
                values = [value for inner, value in pairs if isinstance(inner, ast.Name) and inner.id == name]
                assigned = assigned or bool(values)
                keys = keys.union(*(read(value) for value in values))
            elif isinstance(target, ast.Subscript) and isinstance(target.value, ast.Name) and target.value.id == name:
                keys |= self._indexed(target, site)
        return keys, assigned

    def _indexed(self, target: ast.Subscript, site: str) -> set[str]:
        """``built["key"] = …``: its key."""
        if isinstance(target.slice, ast.Constant) and isinstance(target.slice.value, str):
            return {target.slice.value}
        return self._unread(site, target)

    @staticmethod
    def _method(node: ast.Call, read: Read) -> set[str]:
        """The keys ``update`` and ``setdefault`` add to the variable."""
        if node.func.attr == "update":
            keys = {keyword.arg for keyword in node.keywords if keyword.arg}
            return keys.union(*(read(arg) for arg in node.args))
        if node.func.attr == "setdefault" and node.args:
            return read(ast.Dict(keys=[node.args[0]], values=[ast.Constant(None)]))
        return set()

    def _passed(self, function: ast.AST, name: str, site: str, seen: frozenset[str]) -> set[str] | None:
        """What the callers of ``function`` in the module pass as its parameter ``name``; ``None`` if it has no such
        parameter."""
        arguments = function.args
        positional, named = self._parameters(function)
        is_rest = arguments.kwarg is not None and arguments.kwarg.arg == name
        if name not in named and not is_rest:
            return None
        if function.name in seen:
            return set()
        inner = seen | {function.name}
        keys: set[str] = set()
        for call in self._callers(function.name):
            if is_rest:
                keys |= self._rest(call, named, site, inner)
            else:
                keys |= self.read(self._argument(call, positional, name), self._scope(call), site, inner)
        return keys

    def _rest(self, call: ast.Call, named: set[str], site: str, seen: frozenset[str]) -> set[str]:
        """The keys a caller passes to a ``**`` parameter: its ``**`` parts and the keywords that name no parameter."""
        scope = self._scope(call)
        keys: set[str] = set()
        for keyword in call.keywords:
            if keyword.arg is None:
                keys |= self.read(keyword.value, scope, site, seen)
            elif keyword.arg not in named:
                keys |= self.read(ast.Dict(keys=[ast.Constant(keyword.arg)], values=[keyword.value]), scope, site, seen)
        return keys

    def _filtered(self, comprehension: ast.DictComp, scope: ast.AST, site: str, seen: frozenset[str]) -> set[str]:
        """``{field: … for field, … in … if field in (<known names>)}``: the known names."""
        key = comprehension.key
        for generator in comprehension.generators:
            for condition in generator.ifs:
                if (
                    isinstance(condition, ast.Compare)
                    and isinstance(key, ast.Name)
                    and isinstance(condition.left, ast.Name)
                    and condition.left.id == key.id
                    and isinstance(condition.ops[0], ast.In)
                ):
                    names = self._strings(condition.comparators[0])
                    if names is not None:
                        return names
        return self._unread(site, comprehension)

    def _strings(self, expr: ast.expr) -> set[str] | None:
        if isinstance(expr, ast.Name) and expr.id in self.constants:
            return self._strings(self.constants[expr.id])
        if isinstance(expr, ast.Starred):
            return self._strings(expr.value)
        if isinstance(expr, (ast.Tuple, ast.List, ast.Set)):
            found: set[str] = set()
            for element in expr.elts:
                inner = (
                    {element.value}
                    if isinstance(element, ast.Constant) and isinstance(element.value, str)
                    else self._strings(element)
                )
                if inner is None:
                    return None
                found |= inner
            return found
        return None

    # --- The event a payload is sent for -----------------------------------------------------------------------------

    def _read_events(self, call: ast.Call) -> None:
        scope, site = self._scope(call), self._site(call)
        payload = call.args[2] if len(call.args) > 2 else self._keyword(call, "payload")
        said = call.args[1] if len(call.args) > 1 else self._keyword(call, "name")
        for event, calls, branches in self._events(said, scope):
            self.followed, self.branches = calls, branches
            self.brought[event] |= self._event_data(event, payload, scope, site)

    def _event_data(self, event: str, payload: ast.expr | None, scope: ast.AST, site: str) -> set[str]:
        """What ``event`` brings from the ``payload`` of one of its calls."""
        return self.read(payload, scope, site, frozenset())

    def _events(self, expr: ast.expr | None, scope: ast.AST) -> Iterator[tuple[str, dict[str, ast.Call], dict[str, bool]]]:
        """Each event ``expr`` names, with the calls that lead to it when a helper takes its name and, when a condition
        chooses it, which way that condition went: the payload chosen by the same one is the event's."""
        if isinstance(expr, ast.IfExp):
            for one, went in ((expr.body, True), (expr.orelse, False)):
                for event, calls, branches in self._events(one, scope):
                    yield event, calls, {**branches, ast.unparse(expr.test): went}
        elif isinstance(expr, ast.Name):
            yield from self._named(expr.id, scope)
        elif name := self._event_name(expr):
            yield name, {}, {}
        elif rows := self._table(expr):
            for value in rows:
                yield from self._events(value, scope)
        else:
            self.unnamed.append(ast.unparse(expr) if expr is not None else "nothing")

    def _event_name(self, expr: ast.expr | None) -> str | None:
        """The event ``expr`` is: one written as it is, or a constant of the app's events."""
        name = expr.value if isinstance(expr, ast.Constant) else getattr(self.app_events, getattr(expr, "attr", ""), None)
        return name if isinstance(name, str) else None

    def _table(self, expr: ast.expr | None) -> list[ast.expr]:
        """The values of the table of the module ``expr`` picks one from (``TOLD[step]``)."""
        table = self.constants.get(getattr(getattr(expr, "value", None), "id", "")) if isinstance(expr, ast.Subscript) else None
        return table.values if isinstance(table, ast.Dict) else []

    def _named(self, name: str, scope: ast.AST) -> Iterator[tuple[str, dict[str, ast.Call], dict[str, bool]]]:
        assigned = [
            node.value
            for node in ast.walk(scope)
            if isinstance(node, ast.Assign) and any(isinstance(target, ast.Name) and target.id == name for target in node.targets)
        ]
        assigned += list(self._unpacked(name, scope))
        positional, named = self._parameters(scope) if isinstance(scope, _FUNCTIONS) else ([], set())
        if assigned:
            for value in assigned:
                yield from self._events(value, scope)
        elif name in named:
            yield from self._passed_events(scope, positional, name)
        elif isinstance(getattr(self.app_events, name, None), str):
            yield getattr(self.app_events, name), {}, {}
        else:
            self.unnamed.append(name)

    def _unpacked(self, name: str, scope: ast.AST) -> Iterator[ast.expr]:
        """What ``name`` may be when it is unpacked from a row of a table of the module (``_, event = MOVES[step]``)."""
        for node in ast.walk(scope):
            if not (isinstance(node, ast.Assign) and isinstance(node.value, ast.Subscript) and isinstance(node.value.value, ast.Name)):
                continue
            table, [target] = self.constants.get(node.value.value.id), node.targets
            names = [one.id for one in target.elts if isinstance(one, ast.Name)] if isinstance(target, ast.Tuple) else []
            if name in names and isinstance(table, ast.Dict):
                yield from (row.elts[names.index(name)] for row in table.values if isinstance(row, ast.Tuple))

    def _passed_events(self, helper: ast.AST, positional: list[str], name: str) -> Iterator[tuple[str, dict[str, ast.Call], dict[str, bool]]]:
        """The events the callers of ``helper`` pass as its parameter ``name``. Two modules of an app may each have a
        helper of that name: a call of the other one names no event, and only a helper nobody calls with one is told."""
        before, found = list(self.unnamed), False
        for call in self._all_callers(helper.name):
            passed = self._argument(call, positional, name)
            for event, calls, branches in self._events(passed, self._scope(call)) if passed is not None else ():
                found = True
                yield event, {**calls, helper.name: call}, branches
        if found:
            self.unnamed = before


_READERS: dict[type, Callable[..., set[str]]] = {
    ast.Dict: PayloadReader._dict,
    ast.IfExp: PayloadReader._either,
    ast.BinOp: PayloadReader._merged,
    ast.Name: PayloadReader._name,
    ast.Call: PayloadReader._call,
    ast.DictComp: PayloadReader._filtered,
}


def services_source(folder: Path) -> tuple[str, str]:
    """``(source, its name)`` of a module's writes: its ``services.py``, or the modules of its ``services/`` package one
    after another, so a payload a module builds with a helper of another reads as it did before the split (a line is
    then counted over the joined modules); ``("", …)`` when it has neither."""
    if (folder / "services.py").is_file():
        return (folder / "services.py").read_text(encoding="utf-8"), "services.py"
    modules = sorted((folder / "services").glob("*.py"))
    return "\n".join(module.read_text(encoding="utf-8") for module in modules), "services/"


def _events_module(config: Any) -> ModuleType | None:
    """The ``events`` module of ``config``'s app; ``None`` when it has none."""
    try:
        spec = find_spec(f"{config.name}.events")
    except ModuleNotFoundError:
        return None
    return importlib.import_module(spec.name) if spec else None


@functools.cache
def _sent_by(label: str) -> dict[str, frozenset[str]]:
    """By event, what the app ``label`` sends with it; read once, as its code does not change while it runs."""
    try:
        config = apps.get_app_config(label)
    except LookupError:
        return {}
    source, name = services_source(Path(config.path))
    if not source:
        return {}
    reader = PayloadReader(source, f"apps/{label}/{name}", _events_module(config))
    return {event: frozenset(keys) for event, keys in reader.brought.items()}


def sent(event: str) -> frozenset[str]:
    """The data ``event`` brings as its app sends it, by path below the event (``before.amount``, an object and what it
    holds); none for an event of an app the hub does not have."""
    return _sent_by(event.split(".", 1)[0]).get(event, frozenset())
