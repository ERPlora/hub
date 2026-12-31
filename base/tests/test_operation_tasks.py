"""The tasks of the WORKBOOKs in the catalogue of operations (``base.operation_tasks``): the flows that are done, by
their English title, with the operations each one uses."""

import json
from pathlib import Path

import pytest
from django.conf import settings
from live.meta import all_live_app_configs
from live.operations import registry

from base import operation_tasks, qa_coverage, workbook_operations
from base.operation_tasks import Task, UnknownOperationError, tasks_by_app
from base.operations_catalog import INDEX, TASKS, OperationsCatalogError, build_catalog, write_catalog
from base.queries.app_help import help_of

ROOT = Path(settings.BASE_DIR)


@pytest.fixture(scope="module")
def tasks() -> dict[str, tuple[Task, ...]]:
    return tasks_by_app()


@pytest.fixture(scope="module")
def catalog() -> dict[str, dict]:
    return build_catalog()


def cited_operations() -> dict[str, list[str]]:
    """What each flow cites that is an operation: a model is written with capitals."""
    cited = workbook_operations.cited_operations(ROOT)
    return {flow_id: [name for name in names if name == name.lower()] for flow_id, names in cited.items()}


def by_id(tasks) -> dict[str, Task]:
    return {task.id: task for of_app in tasks.values() for task in of_app}


def test_booking_from_the_agenda_is_a_task_of_appointments_with_what_it_uses_in_order(tasks):
    booking = tasks["appointment"][0]
    assert (booking.id, booking.title, booking.steps) == ("APPOINTMENT-F01", "Book an appointment from the agenda", True)
    assert booking.operations == workbook_operations.operations_of("APPOINTMENT-F01")
    assert "appointment.appointment.create" in booking.operations


def test_every_flow_done_with_operations_is_a_task_and_no_other(tasks):
    flows = qa_coverage.workbook_flows(ROOT)
    done = {flow_id for flow_id, names in cited_operations().items() if names and flows[flow_id].done}
    assert set(by_id(tasks)) == done
    assert len(done) > 500


def test_a_task_says_whether_its_app_s_help_gives_its_steps(tasks):
    """``base.help.get`` only tells the flows done on a screen of its app: the id of another one reads nothing there."""
    published = {
        flow.id
        for config in all_live_app_configs()
        if config.help is not None
        for flow in help_of(config, "en")[1].flows
    }
    assert {task.id for task in by_id(tasks).values() if task.steps} == published & set(by_id(tasks))


def test_every_operation_a_workbook_cites_exists(tasks):
    cited = {name for names in cited_operations().values() for name in names}
    assert cited - set(registry) == set()


def test_a_cited_operation_that_does_not_exist_stops_it_with_its_name_and_its_flow(monkeypatch, tmp_path):
    cited = {"APPOINTMENT-F01": ("appointment.appointment.create", "appointment.appointment.bok")}
    monkeypatch.setattr(workbook_operations, "cited_operations", lambda root: cited)
    with pytest.raises(UnknownOperationError, match=r"APPOINTMENT-F01.*appointment\.appointment\.bok"):
        tasks_by_app()
    with pytest.raises(OperationsCatalogError, match=r"appointment\.appointment\.bok"):
        write_catalog(tmp_path / "operations")
    assert not (tmp_path / "operations").exists()


def test_a_model_cited_beside_the_operations_is_not_one_of_them(monkeypatch):
    cited = {"APPOINTMENT-F01": ("tax.TaxCategory", "appointment.appointment.create")}
    monkeypatch.setattr(workbook_operations, "cited_operations", lambda root: cited)
    assert tasks_by_app()["appointment"][0].operations == ("appointment.appointment.create",)


def test_the_catalogue_writes_the_tasks_of_each_app(catalog, tasks):
    assert set(catalog[TASKS]) == set(catalog[INDEX])
    [booking, *_] = catalog[TASKS]["appointment"]
    assert booking == {
        "id": "APPOINTMENT-F01", "title": "Book an appointment from the agenda", "steps": True,
        "operations": list(tasks["appointment"][0].operations),
    }


def test_each_operation_says_the_tasks_it_takes_part_in_also_those_of_other_apps(catalog):
    for name, contract in ((name, one) for file, ops in catalog.items() if "." in file and file not in (INDEX, TASKS) for name, one in ops.items()):
        assert contract["tasks"] == [
            {"id": task["id"], "title": task["title"]}
            for app in sorted(catalog[TASKS]) for task in catalog[TASKS][app] if name in task["operations"]
        ]
    assert {"id": "APPOINTMENT-F01", "title": "Book an appointment from the agenda"} in (
        catalog["appointment.json"]["appointment.appointment.create"]["tasks"]
    )


def test_what_a_task_uses_has_a_route_or_its_contract_says_it_has_none(catalog):
    routes = {name: one["route"] for file, ops in catalog.items() if file not in (INDEX, TASKS) for name, one in ops.items()}
    used = {name for of_app in catalog[TASKS].values() for task in of_app for name in task["operations"]}
    assert used <= set(routes)
    without = {app: {f"{app}.{entity}.{action}" for entity, actions in entities.items() for action in actions["without_route"]}
               for app, entities in catalog[INDEX].items()}
    assert all((routes[name] is None) == (name in without[name.split(".")[0]]) for name in used)


def test_the_titles_are_english_whatever_the_active_language():
    from django.utils import translation

    with translation.override("es"):
        assert tasks_by_app()["appointment"][0].title == "Book an appointment from the agenda"


def test_the_catalogue_is_json_a_task_s_steps_are_not_in_it(catalog):
    assert "Tap a free slot" not in json.dumps(catalog[TASKS])
    assert operation_tasks.LANGUAGE == "en"
