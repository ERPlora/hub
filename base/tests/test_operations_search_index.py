"""The index of what each operation and each task of the WORKBOOKs says, worked out once per process."""

import hashlib
import json
import os
import subprocess
import sys

import pytest
from django.conf import settings

from base import operations_search_index, operations_told
from base.catalog.workbooks import MAINTAINERS_HEADING
from base.operations_search_index import Task, operations_by_word, tasks, weights


@pytest.fixture(scope="module")
def index():
    return operations_search_index.current()


def routed() -> set[str]:
    return {name for operations in operations_told.current()._apps.values() for name in operations}


def test_every_operation_with_a_route_is_found_by_the_words_of_its_name_and_no_other_is(index):
    assert {name for found in index["operations"].values() for name in found} == routed()


def test_a_task_has_its_title_and_the_operations_with_a_route_it_uses(index):
    booking = index["tasks"]["APPOINTMENT-F01"]
    assert booking["title"] == "Book an appointment from the agenda"
    assert "appointment.appointment.create" in booking["operations"]
    assert {name for task in index["tasks"].values() for name in task["operations"]} <= routed()
    assert all(task["operations"] for task in index["tasks"].values())


def test_a_task_is_found_in_english_and_in_spanish(index):
    assert "APPOINTMENT-F01" in index["english"]["appoint"]
    assert "APPOINTMENT-F01" in index["spanish"]["cit"]
    for language in ("english", "spanish"):
        assert {task for found in index[language].values() for task in found} == set(index["tasks"])


def test_only_the_tasks_that_are_done_are_indexed(tmp_path):
    flow = "### DEMO-F0{n} {title}\nEstado: {status}\nPasos: pulsa **Crear**.\n\n"
    text = "## Flujos\n\n" + flow.format(n=1, title="Crear", status="hecho") + flow.format(n=2, title="Borrar", status="por hacer")
    text += MAINTAINERS_HEADING
    (tmp_path / "WORKBOOK.md").write_text(text)
    assert tasks(tmp_path, "es") == {"DEMO-F01": Task("Crear", "pulsa **Crear**.")}


def test_a_workbook_with_no_current_translation_has_no_tasks_in_that_language(tmp_path):
    (tmp_path / "WORKBOOK.md").write_text("## Flujos\n\n### DEMO-F01 Crear\nEstado: hecho\nPasos: pulsa.\n\n" + MAINTAINERS_HEADING)
    assert tasks(tmp_path, "en") == {}


def test_a_word_weighs_more_where_it_is_rarer_repeated_or_in_a_shorter_text():
    found = weights({"a": "refund", "b": "refund sale sale", "c": "sale till", "d": "sale till drawer money cash"}, "english")
    assert set(found["refund"]) == {"a", "b"}
    assert found["refund"]["a"] > found["refund"]["b"]
    assert found["refund"]["b"] > found["sale"]["c"]
    assert found["till"]["c"] > found["till"]["d"]


def test_the_name_of_an_operation_weighs_more_than_its_description():
    told = {"x.sale.refund": ("Sales", "Gives money back."), "x.sale.list": ("Sales", "The sales, each with its refund.")}
    found = operations_by_word(told)["refund"]
    assert found["x.sale.refund"] > found["x.sale.list"]


def test_it_is_worked_out_from_the_catalogue_of_the_process_once_and_kept_while_the_process_lives(monkeypatch):
    indexed = []

    def index_of(catalog) -> dict:
        indexed.append(catalog)
        return {"operations": {}, "tasks": {}, "english": {}, "spanish": {}}

    monkeypatch.setattr(operations_search_index._current, "_kept", None)
    monkeypatch.setattr(operations_search_index, "index_of", index_of)
    assert operations_search_index.current() is operations_search_index.current()
    assert indexed == [operations_told.current()]


def digest() -> str:
    """What a process tells of every app and searches, in the order it says it."""
    told = [operations_told.current()._texts, operations_search_index.current()]
    return hashlib.sha256(json.dumps(told).encode()).hexdigest()


def test_every_process_works_out_the_same_catalogue_and_the_same_index():
    """The browser keeps the contracts by the release: two processes of it that told them otherwise would mix them. The
    other one shuffles its sets in another order."""
    script = f"import django; django.setup(); from {__name__} import digest; print(digest())"
    said = subprocess.run(
        [sys.executable, "-c", script], cwd=settings.BASE_DIR, env={**os.environ, "PYTHONHASHSEED": "7"},
        capture_output=True, text=True, check=True,
    )
    assert said.stdout.split()[-1] == digest()
