"""No list of the automation editor offers two entries that read the same (FLOW-F11, FLOW-F37): whoever builds an
automation picks by the name alone, so two that read the same («Origen» for who wrote a WhatsApp message and for where it
came from; «Cliente» for the customer by their card and by their name) are picked blind. Checked over the whole catalog,
in both languages, each entry named as the screens name it, with the server's side of their words:

- the data a step leaves and an event brings, of «Which data?» (``path_label``); what the editor adds to a step by itself
  is checked by ``frontend/lib/data-names.test.ts``;
- the data an action asks for, of «Add information» and «Fix a datum» (``field_label``);
- the actions and the events of each app, of «What to do», «What to look up», «Add a read or an action» and «Choose
  what happens» (``action_label``, ``event_label``).

The browser walks check, besides, every list open on the screen (``expectInWords`` of ``tests/e2e/flow-helpers.ts``)."""

from collections import defaultdict
from collections.abc import Callable, Iterable

import pytest
from django.apps import apps
from django.utils import translation

from apps.flow import queries
from apps.flow.phrasing import Phrasing, action_label, event_label, field_label, path_label

from .conftest import A, HUB_DB, run
from .test_field_words import event_names

pytestmark = HUB_DB

#: What «More options» of a step adds to what its action leaves: whether it was skipped, or failed and with which code.
OF_ITS_OPTIONS = ("skipped", "failed", "error_code")


def same_name(entries: Iterable[str], said: Callable[[str], str]) -> dict[str, list[str]]:
    """``{name: the entries that share it}``, of the different ``entries`` as ``said`` names them; capitals do not tell
    two names apart."""
    named: dict[str, list[str]] = defaultdict(list)
    for entry in sorted(set(entries)):
        named[said(entry).casefold()].append(entry)
    return {name: shared for name, shared in named.items() if len(shared) > 1}


def paths_of(p: Phrasing) -> Callable[[str], str]:
    return lambda path: path_label(path, p)


def test_two_data_that_share_a_name_are_found_wherever_they_are():
    assert same_name(["input.project", "input.project_id", "input.title", "input.title"], paths_of(Phrasing("en"))) == {
        "project": ["input.project", "input.project_id"],
    }
    assert same_name(["input.sale.total", "input.refund.total"], paths_of(Phrasing("en"))) == {}


@pytest.mark.parametrize("language", ["en", "es"])
def test_what_a_step_leaves_never_has_two_data_of_one_name(language):
    found: dict[str, list[str]] = {}
    for name, op in queries.catalog.ask_first_catalog(A).items():
        p = Phrasing(language, ({"id": "s1", "kind": op.kind, "operation": name},))
        left = [f"steps.s1.{datum}" for datum in (*queries.catalog.action_outputs(op), *OF_ITS_OPTIONS)]
        found |= {f"{label}: {', '.join(data)}": [name] for label, data in same_name(left, paths_of(p)).items()}
    assert found == {}


@pytest.mark.parametrize("language", ["en", "es"])
def test_what_an_event_brings_never_has_two_data_of_one_name(language):
    brought: dict[str, list[str]] = defaultdict(list)
    for datum, places in event_names()[0].items():
        for place in places:
            brought[place].append(f"input.{datum}")
    # Positive control: a WhatsApp message that arrives brings its direction and its source in one payload.
    assert any({"input.direction", "input.source"} <= set(data) for data in brought.values())
    assert {place: same for place, data in brought.items() if (same := same_name(data, paths_of(Phrasing(language))))} == {}


def offered(fields: list[dict]) -> list[str]:
    """The data of an action as «Add information» and «Fix a datum» offer them: a record it takes by its id or by its
    words (``by_id``) once, by its words (``unsetFields`` of ``frontend/lib/twins.ts``)."""
    ids = {field["by_id"] for field in fields if field["by_id"]}
    return [field["name"] for field in fields if field["name"] not in ids]


def twice_in_an_action(language: str, data: Callable[[list[dict]], list[str]] = offered) -> list[str]:
    """``<action>: <name>`` for each name two data of one action share, as ``data`` offers them."""
    p = Phrasing(language)
    found = []
    for name, op in queries.catalog.ask_first_catalog(A).items():
        fields = queries.catalog.action_fields(op)
        found += [f"{name}: {label}" for label in same_name(data(fields), lambda field, name=name: field_label(field, p, name))]
    return found


@pytest.mark.parametrize("language", ["en", "es"])
def test_the_data_an_action_asks_for_never_have_two_of_one_name(language):
    assert twice_in_an_action(language) == []


def test_the_check_finds_a_record_offered_by_its_id_beside_its_words():
    """Positive control: offering every datum apart, as «Fix a datum» did, the customer of a cancellation is twice."""
    assert "appointment.appointment.cancel: cliente" in twice_in_an_action("es", lambda fields: [field["name"] for field in fields])


@pytest.mark.parametrize("language", ["en", "es"])
def test_two_actions_or_two_events_of_one_app_never_share_a_name(language):
    """Each picker shows an entry by its words with its app under it, so two of one app must read apart."""
    p = Phrasing(language)
    with translation.override(language):
        ops = queries.catalog.ask_first_catalog(A)
        events = {event.name: event.app_name for event in run("flow.catalog.read").events}
        actions = same_name(ops, lambda name: f"{apps.get_app_config(ops[name].app_label).verbose_name} · {action_label(ops[name], language)}")
        happens = same_name(events, lambda name: f"{events[name]} · {event_label(name, p)}")
    assert len(ops) > 100 and len(events) > 50
    assert (actions, happens) == ({}, {})
