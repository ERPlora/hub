"""The tasks of the WORKBOOKs each operation takes part in (``base.workbook_tasks``): the flows that are done and use it,
by their services tables or their «Operaciones» key, with their English title."""

from base import workbook_tasks
from base.catalog.workbooks import user_part
from base.workbook_sections import marked
from base.workbook_tasks import Task, operations_cited, operations_of, tasks_by_operation, tasks_of

SOURCE = """\
# Muestra
Prefijo: SAMPLE

## Flujos

### SAMPLE-F01 Crear una cosa
Estado: hecho
Pantalla: Lista

### SAMPLE-F02 Renombrar una cosa
Estado: hecho (solo el responsable)
Operaciones: `sample.item.get`, `.rename`

### SAMPLE-F03 Archivar una cosa
Estado: pendiente
Operaciones: `sample.item.archive`

## Para quien lo mantiene

| Qué hace | Flujos | Servicio |
|---|---|---|
| Crea | F01, F03 | `sample.item.create` |
| Lista | F01, F02 | `sample.item.list` |
| Lee una | F02 | `sample.item.get` |
"""

ENGLISH = """\
## Flows

### SAMPLE-F01 Create a thing
Status: done
Screen: List

### SAMPLE-F02 Rename a thing
Status: done (only the manager)
Operations: `sample.item.get`, `.rename`

### SAMPLE-F03 Archive a thing
Status: pending
Operations: `sample.item.archive`
"""

CREATE, RENAME = Task("SAMPLE-F01", "Create a thing"), Task("SAMPLE-F02", "Rename a thing")


def manuals(root, source=SOURCE, english: str | None = ENGLISH):
    """The WORKBOOK of a made-up app under ``root`` and, unless ``english`` is ``None``, its current English one."""
    folder = root / "apps" / "sample"
    folder.mkdir(parents=True)
    (folder / "WORKBOOK.md").write_text(source, encoding="utf-8")
    if english is not None:
        (folder / "WORKBOOK.en.md").write_text(marked(user_part(source), english), encoding="utf-8")
    return root


def test_an_operation_takes_part_in_each_done_flow_that_uses_it_in_the_order_written(tmp_path):
    assert tasks_by_operation(manuals(tmp_path)) == {
        "sample.item.create": (CREATE,),
        "sample.item.list": (CREATE, RENAME),
        "sample.item.get": (RENAME,),
        "sample.item.rename": (RENAME,),
    }


def test_a_flow_not_done_is_no_task_of_what_it_uses(tmp_path):
    tasks = tasks_by_operation(manuals(tmp_path))
    assert "sample.item.archive" not in tasks
    assert all(task.id != "SAMPLE-F03" for used_in in tasks.values() for task in used_in)


def test_another_app_s_table_that_names_a_flow_links_its_operation_with_it(tmp_path):
    root = manuals(tmp_path)
    other = root / "apps" / "other"
    other.mkdir()
    (other / "WORKBOOK.md").write_text(
        "# Otra\n\n## Flujos\n\nNada.\n\n## Para quien lo mantiene\n\n"
        "| Qué da | Flujos | Servicio |\n|---|---|---|\n| Lo suyo | SAMPLE-F02 | `other.thing.list` |\n",
        encoding="utf-8",
    )
    assert tasks_by_operation(root)["other.thing.list"] == (RENAME,)


def test_without_a_current_english_one_the_title_is_the_source_s(tmp_path):
    tasks = tasks_by_operation(manuals(tmp_path, english=None))
    assert tasks["sample.item.list"] == (Task("SAMPLE-F01", "Crear una cosa"), Task("SAMPLE-F02", "Renombrar una cosa"))


def test_what_each_flow_cites_as_an_operation_is_read_done_or_not(tmp_path):
    assert operations_cited(manuals(tmp_path)) == {
        "SAMPLE-F01": ("sample.item.create", "sample.item.list"),
        "SAMPLE-F02": ("sample.item.list", "sample.item.get", "sample.item.rename"),
        "SAMPLE-F03": ("sample.item.create", "sample.item.archive"),
    }


def test_the_hub_s_operations_are_told_their_tasks_in_english():
    assert {"id": "APPOINTMENT-F03", "title": "Confirm a pending appointment"} in tasks_of(
        "appointment.appointment.confirm"
    )
    assert tasks_of("sample.item.none") == []


def test_the_operations_of_a_task_come_from_its_table_and_its_key_in_the_order_written(tmp_path, settings):
    settings.BASE_DIR = manuals(tmp_path)
    assert operations_of("SAMPLE-F02") == ("sample.item.list", "sample.item.get", "sample.item.rename")
    assert operations_of("SAMPLE-F99") == ()


def test_the_hub_s_workbooks_are_read_once_per_process(monkeypatch):
    tasks_of("appointment.appointment.confirm")

    def read_again(root):
        raise AssertionError("the WORKBOOKs are read again")

    monkeypatch.setattr(workbook_tasks.qa_coverage, "workbooks", read_again)
    assert tasks_of("appointment.appointment.confirm")
    assert operations_of("APPOINTMENT-F03")
