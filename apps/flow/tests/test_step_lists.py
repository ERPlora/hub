"""hub#4471 (FLOW-F10, FLOW-F25): «Only if… Priority equal to High» on the task an earlier step creates never held. The
value was typed, the screen says «High» and the step leaves `high`. The catalog gives each action's data that only take
the values of a list, with their words, as it does with an event's, and the assistant's card says them."""

import dataclasses

import pytest
from ninja import Schema

from apps.flow import phrasing
from apps.flow.queries.catalog import output_lists, step_lists, yes_or_no
from live.operations import registry

from .conftest import HUB_DB, ctx_for, run

pytestmark = HUB_DB

CREATE = "task.task.create"
STEP = {"id": "s1", "kind": "command", "operation": CREATE, "params": {}}


def left_by(name: str, language: str) -> dict[str, dict[str, str]]:
    [action] = run("flow.catalog.read", {"names": [name]}, ctx_for(language=language)).actions
    return {datum: {choice.value: choice.label for choice in values} for datum, values in action.output_choices.items()}


@pytest.mark.parametrize(("language", "high", "done"), [("es", "Alta", "Hecha"), ("en", "High", "Done")])
def test_the_catalog_gives_the_values_of_what_a_step_leaves_with_their_words(language, high, done):
    lists = left_by(CREATE, language)
    assert lists["priority"]["high"] == high
    assert lists["status"]["done"] == done
    assert "title" not in lists


@pytest.mark.parametrize("language", ["en", "es"])
@pytest.mark.parametrize(
    ("action", "origin"),
    [("reservation.reservation.get", "waitlist"), ("invoice.catalog_item.search", "product"), ("service.grant.get", "sale")],
)
def test_every_origin_a_step_leaves_is_offered_by_its_words(action, origin, language):
    """hub#3019: one origin without words left the whole list as the app keeps it («Source not equal to whatsapp»)."""
    assert left_by(action, language)["source"].get(origin)


def test_a_list_with_a_value_nobody_gave_words_to_is_not_offered():
    """A printer job's `status` has its words as a job's, not as a printer's: half a list would hide values."""
    assert "status" not in output_lists(registry["printing.printer.test"], phrasing.current())


def test_a_condition_on_a_step_says_its_value_by_its_words():
    said = phrasing.Phrasing("es", (STEP,), step_lists([STEP], "es"))
    assert phrasing.describe_clause("steps.s1.priority", "eq", "high", said) == "1. Crear una tarea › Prioridad igual a Alta"
    assert "Alta (no está en la lista)" in phrasing.describe_clause("steps.s1.priority", "eq", "Alta", said)


def test_a_step_that_only_counts_leaves_no_list():
    counts = {"id": "s1", "kind": "query", "operation": "task.task.list", "params": {}, "result": "count"}
    assert step_lists([counts], "es") == {}


def test_the_catalog_says_which_data_a_step_leaves_are_a_yes_or_a_no():
    """hub#5188: the screen offers Yes and No for each of them, also inside an object and when it may come empty."""
    names = ["customer.customer.list", "task.task.create"]
    by_name = {action.name: action for action in run("flow.catalog.read", {"names": names}, ctx_for()).actions}
    found = by_name["customer.customer.list"]
    assert {"is_active", "found"} <= set(found.yes_no) <= set(found.outputs)
    assert not {"name", "count"} & set(found.yes_no)
    assert "title" not in by_name["task.task.create"].yes_no


def test_a_yes_or_no_inside_an_object_or_that_may_come_empty_is_one_too():
    class Line(Schema):
        free: bool

    class Left(Schema):
        line: Line
        lines: list[Line]
        sure: bool | None
        note: str | None

    assert yes_or_no(dataclasses.replace(registry[CREATE], output=Left)) == ["line.free", "sure"]
