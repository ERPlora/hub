"""Every datum of an event that only takes the values of a list has its words (FLOW-F10 and F11, hub#3340): «Which
data?» said «Document type e.g. invoice» and «Payment method name e.g. Card» on a Spanish screen, because only two apps
listed what their events bring (``events.choices()``). This net reads what the services of every installed app record and
fails on a datum kept as a code that its app does not list, so the next one cannot slip by:

- one named as a field with choices of a model of its app (``status``, ``document_type``);
- one the service writes as a word of its own (``"source": "manual"``).

Each value listed is then said as a person reads it, in the two languages, and never as it is kept."""

import ast
import functools
import importlib
import re
from collections import defaultdict
from collections.abc import Iterator
from importlib.util import find_spec
from pathlib import Path
from types import ModuleType, SimpleNamespace

import pytest
from django.utils import translation

from apps.flow import queries
from apps.flow.queries.catalog import event_choices, installed_apps
from apps.flow.queries.values import words_for

from .conftest import A, HUB_DB
from .internal_codes import internal_codes_in
from .test_field_words import _FUNCTIONS, PayloadReader, services_source

pytestmark = HUB_DB


class EventReader(PayloadReader):
    """What each event of a module brings (``brought``), and which of it the service writes as a word of its own
    (``written``): a helper that records several events is read once per call, with what that call passes."""

    def __init__(self, source: str, where: str, events: ModuleType | SimpleNamespace):
        self.events = events
        self.followed: dict[str, ast.Call] = {}
        self.branches: dict[str, bool] = {}
        self.literal: set[str] = set()
        super().__init__(source, where)
        self.brought: dict[str, set[str]] = defaultdict(set)
        self.written: dict[str, set[str]] = defaultdict(set)
        self.unnamed: list[str] = []
        for node in ast.walk(self.tree):
            if isinstance(node, ast.Call) and self._called(node) == "record_event":
                scope = self._scope(node)
                payload = node.args[2] if len(node.args) > 2 else self._keyword(node, "payload")
                for event, calls, branches in self._events(node.args[1], scope):
                    self.followed, self.branches, self.literal = calls, branches, set()
                    self.brought[event] |= self.read(payload, scope, where, frozenset())
                    self.written[event] |= self.literal
        self.followed, self.branches = {}, {}

    def _callers(self, function: str) -> list[ast.Call]:
        return [self.followed[function]] if function in self.followed else super()._callers(function)

    def read(self, expr, scope, site, seen):
        if isinstance(expr, ast.IfExp) and (taken := self.branches.get(ast.unparse(expr.test))) is not None:
            return self.read(expr.body if taken else expr.orelse, scope, site, seen)
        if isinstance(expr, ast.Dict):
            self.literal |= {key.value for key, value in zip(expr.keys, expr.values, strict=True) if isinstance(key, ast.Constant) and self._own_word(value)}
        return super().read(expr, scope, site, seen)

    @staticmethod
    def _own_word(value: ast.expr) -> bool:
        """Whether the service writes ``value`` itself, as a word (``"manual"``), in one way or the other."""
        options = [value.body, value.orelse] if isinstance(value, ast.IfExp) else [value]
        return any(isinstance(one, ast.Constant) and isinstance(one.value, str) and one.value for one in options)

    def _events(self, expr: ast.expr, scope: ast.AST) -> Iterator[tuple[str, dict[str, ast.Call], dict[str, bool]]]:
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
            self.unnamed.append(ast.unparse(expr))

    def _event_name(self, expr: ast.expr) -> str | None:
        """The event ``expr`` is: one written as it is, or a constant of the app's events."""
        name = expr.value if isinstance(expr, ast.Constant) else getattr(self.events, getattr(expr, "attr", ""), None)
        return name if isinstance(name, str) else None

    def _table(self, expr: ast.expr) -> list[ast.expr]:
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
        elif isinstance(getattr(self.events, name, None), str):
            yield getattr(self.events, name), {}, {}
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
        for call in super()._callers(helper.name):
            passed = self._argument(call, positional, name)
            for event, calls, branches in self._events(passed, self._scope(call)) if passed is not None else ():
                found = True
                yield event, {**calls, helper.name: call}, branches
        if found:
            self.unnamed = before


@functools.cache
def module_events(config) -> EventReader | None:
    source, name = services_source(Path(config.path))
    if not source or find_spec(f"{config.name}.events") is None:
        return None
    return EventReader(source, f"apps/{config.label}/{name}", importlib.import_module(f"{config.name}.events"))


@functools.cache
def coded_data() -> dict[str, frozenset[str]]:
    """``{event: the data it brings as a code}`` of every installed app."""
    found: dict[str, frozenset[str]] = {}
    for config in installed_apps().values():
        reader = module_events(config)
        if reader is None:
            continue
        with_choices = {field.name for model in config.get_models() for field in model._meta.get_fields() if getattr(field, "choices", None)}
        for event, data in reader.brought.items():
            codes = {datum for datum in data if datum.split(".")[-1] in with_choices} | (reader.written[event] & data)
            # One that holds others («source.type») is no value itself.
            found[event] = frozenset(datum for datum in codes if not any(other.startswith(f"{datum}.") for other in data))
    return found


SAMPLE = '''
TOLD = {"sent": events.SENT, "failed": events.FAILED}
MOVES = {"close": ("open", events.CLOSED), "send": ("closed", events.SENT)}


def _tell(ctx, name, item, **extra):
    record_event(ctx, name, {"id": item.id, **extra})


def send(ctx, item, step):
    _tell(ctx, events.CREATED, item, status=item.status)
    _tell(ctx, events.CLOSED, item, reason="product_deleted")
    record_event(ctx, TOLD[step], {"way": "by_hand" if item else "alone", "note": ""})
    moved = events.CREATED if item else events.CLOSED
    record_event(ctx, moved, {"moved": 1})
    told = {"why": "full"} if step else {"how": 1}
    record_event(ctx, events.FAILED if step else events.SENT, told)
    _, event = MOVES[step]
    record_event(ctx, event, {"move": 1})
    record_event(ctx, unknown_name(), {})
'''


def test_the_reader_tells_what_each_event_brings():
    names = SimpleNamespace(SENT="a.b.sent", FAILED="a.b.failed", CREATED="a.b.created", CLOSED="a.b.closed")
    reader = EventReader(SAMPLE, "sample.py", names)
    assert reader.brought == {
        "a.b.created": {"id", "status", "moved"},
        "a.b.closed": {"id", "reason", "moved", "move"},
        "a.b.sent": {"way", "note", "how", "move"},
        "a.b.failed": {"way", "note", "why"},
    }
    assert {event: data for event, data in reader.written.items() if data} == {
        "a.b.closed": {"reason"},
        "a.b.sent": {"way"},
        "a.b.failed": {"way", "why"},
    }
    assert reader.unnamed == ["unknown_name()"]


def test_the_reader_names_every_event_the_apps_record():
    readers = {label: module_events(config) for label, config in installed_apps().items()}
    assert {label: reader.unnamed for label, reader in readers.items() if reader and reader.unnamed} == {}
    recorded = {event for reader in readers.values() if reader for event in reader.brought}
    assert {"sale.sale.completed", "whatsapp_inbox.message.received", "task.task.status_changed"} <= recorded


def test_every_datum_an_event_brings_as_a_code_is_listed_by_its_app():
    coded = coded_data()
    # Positive control: what hub#3340 saw, and a word the service writes itself.
    assert "document_type" in coded["sale.sale.completed"]
    assert "source" in coded["verifactu.chain.recovered"]
    offered = queries.catalog._events_of(installed_apps())
    missing = {event: sorted(data - set(event_choices(event))) for event, data in sorted(coded.items()) if event in offered}
    assert {event: data for event, data in missing.items() if data} == {}


#: The codes the reader cannot tell by their name, read one by one from what the services record: kept under a name that
#: is no field with choices, or written with a constant.
BY_HAND = [
    ("sale.sale.completed", "payment_method_name"),
    ("sale.order.fired", "channel"),
    ("sale.order.fired", "priority"),
    ("task.task.status_changed", "from"),
    ("task.task.status_changed", "to"),
    ("reservation.reservation.status_changed", "previous_status"),
    ("inventory.stock.threshold_crossed", "crossing"),
    ("cash_register.movement.added", "app"),
    ("combo.option.deleted", "reason"),
    ("invoice.invoice.issued", "source.type"),
]


@pytest.mark.parametrize(("event", "datum"), BY_HAND)
def test_a_code_that_goes_by_a_name_of_its_own_is_listed_too(event, datum):
    assert event_choices(event).get(datum), (event, datum)


def test_every_list_an_app_gives_is_one_this_net_would_miss_if_it_went():
    """One that neither the reader nor ``BY_HAND`` knows could be taken out of its app with every test green."""
    known = {event: set(data) for event, data in coded_data().items()}
    for event, datum in BY_HAND:
        known.setdefault(event, set()).add(datum)
    unknown = {event: sorted(set(event_choices(event)) - known.get(event, set())) for event in queries.catalog._events_of(installed_apps())}
    assert {event: data for event, data in unknown.items() if data} == {}, "add them to BY_HAND"


def test_no_app_lists_a_datum_its_event_does_not_bring():
    readers = [reader for config in installed_apps().values() if (reader := module_events(config))]
    brought = {event: data for reader in readers for event, data in reader.brought.items()}
    stray = {event: sorted(set(event_choices(event)) - brought.get(event, set())) for event in queries.catalog._events_of(installed_apps())}
    assert {event: data for event, data in stray.items() if data} == {}


def walked(event: str, language: str) -> Iterator[tuple[str, object, str, str]]:
    """Each value the app of ``event`` lists: where it is, the value, its words and how a text a person reads says it."""
    say = words_for([], language, A, {}, event)
    for datum, values in event_choices(event).items():
        for one in values:
            yield f"{event} {datum}", one["value"], one["label"], say(f"input.{datum}", one["value"])


@pytest.mark.parametrize("language", ["en", "es"])
def test_each_value_of_an_event_is_said_by_its_words_never_as_it_is_kept(language):
    with translation.override(language):
        each = [row for event in queries.catalog._events_of(installed_apps()) for row in walked(event, language)]
        assert len(each) > 100
        assert [(where, kept, said) for where, kept, label, said in each if said != label or internal_codes_in(f"e.g. {said}")] == []
        # The detector of the screens' tests catches each one if it were said as it is kept; a number has no words to miss.
        coded = [(where, kept) for where, kept, label, _ in each if kept != label and re.search(r"[a-z]", str(kept), re.IGNORECASE)]
        assert [(where, kept) for where, kept in coded if internal_codes_in(f"e.g. {kept}") == []] == []
