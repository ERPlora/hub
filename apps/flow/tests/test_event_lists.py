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
from apps.flow.payloads import PayloadReader, services_source
from apps.flow.queries.catalog import event_choices, installed_apps
from apps.flow.queries.values import words_for

from .conftest import A, HUB_DB
from .internal_codes import internal_codes_in

pytestmark = HUB_DB


class EventReader(PayloadReader):
    """What each event of a module brings (``brought``) and which of it the service writes as a word of its own
    (``written``)."""

    def __init__(self, source: str, where: str, events: ModuleType | SimpleNamespace):
        self.literal: set[str] = set()
        self.written: dict[str, set[str]] = defaultdict(set)
        super().__init__(source, where, events)

    def _event_data(self, event, payload, scope, site):
        self.literal = set()
        data = super()._event_data(event, payload, scope, site)
        self.written[event] |= self.literal
        return data

    def read(self, expr, scope, site, seen):
        if isinstance(expr, ast.Dict):
            self.literal |= {key.value for key, value in zip(expr.keys, expr.values, strict=True) if isinstance(key, ast.Constant) and self._own_word(value)}
        return super().read(expr, scope, site, seen)

    @staticmethod
    def _own_word(value: ast.expr) -> bool:
        """Whether the service writes ``value`` itself, as a word (``"manual"``), in one way or the other."""
        options = [value.body, value.orelse] if isinstance(value, ast.IfExp) else [value]
        return any(isinstance(one, ast.Constant) and isinstance(one.value, str) and one.value for one in options)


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
