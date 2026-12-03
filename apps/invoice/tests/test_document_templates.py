"""The business's document templates (INVOICE-F39): made, changed and deleted by whoever keeps the numbering, read by
whoever makes quotes, one at most used for new documents, each business's its own."""

import pytest
from live.errors import Conflict, NotFound, PermissionDenied
from live.models import OutboxEvent
from pydantic import ValidationError

from apps.invoice.models import DocumentTemplate
from apps.invoice.tests.conftest import B, HUB_DB, ctx_for, fields, run
from base.tenancy.context import use_hub

pytestmark = HUB_DB

SAVED, DELETED = "invoice.template.saved", "invoice.template.deleted"
TERMS = {"kind": "text", "title": "Conditions", "body": "Valid for 30 days."}
SCOPE = {"kind": "text", "title": "Scope", "body": "Bathroom renovation."}


def events(name: str) -> list[dict]:
    return list(OutboxEvent.objects.filter(name=name).order_by("created_at", "id").values_list("payload", flat=True))


def create(ctx=None, **data):
    return run("invoice.template.create", data, ctx)


def update(template, ctx=None, **data):
    return run("invoice.template.update", {"template_id": str(template.id), **data}, ctx)


def read(template, ctx=None):
    return run("invoice.template.get", {"template_id": str(template.id)}, ctx)


def listed(ctx=None) -> list[tuple[str, bool]]:
    return [(row.name, row.is_default) for row in run("invoice.template.list", {}, ctx).templates]


def test_a_template_keeps_its_name_colour_blocks_and_footer_note():
    saved = create(name="Reformas", color="#AA3300", blocks=[SCOPE, TERMS], notes="Thank you.")

    shown = read(saved)
    assert (shown.name, shown.color, shown.notes, shown.is_default) == ("Reformas", "#aa3300", "Thank you.", False)
    assert [block.model_dump() for block in shown.blocks] == [{"kind": "lines", "title": "", "body": ""}, SCOPE, TERMS]
    assert events(SAVED) == [{"template_id": str(saved.id), "name": "Reformas"}]


def test_a_new_template_takes_the_documents_colour_and_no_text():
    shown = read(create(name="Reformas"))
    assert (shown.color, shown.blocks, shown.notes) == ("#0091ce", [], "")


def test_only_one_template_is_used_for_new_documents():
    create(name="Reformas", is_default=True)
    maintenance = create(name="Mantenimiento")
    update(maintenance, is_default=True)
    assert listed() == [("Mantenimiento", True), ("Reformas", False)]


def test_a_change_touches_only_what_it_sends():
    saved = create(name="Reformas", color="#aa3300", blocks=[TERMS], notes="Thank you.")
    update(saved, name="Obras")
    shown = read(saved)
    assert (shown.name, shown.color, shown.notes, len(shown.blocks)) == ("Obras", "#aa3300", "Thank you.", 2)
    assert [event["name"] for event in events(SAVED)] == ["Reformas", "Obras"]


def test_saving_what_it_already_has_tells_nothing():
    saved = create(name="Reformas", blocks=[TERMS])
    update(saved, name="Reformas", blocks=[TERMS])
    assert len(events(SAVED)) == 1


def test_no_texts_at_all_is_a_template_without_blocks():
    saved = create(name="Reformas", blocks=[TERMS])
    update(saved, blocks=[], notes="")
    assert read(saved).blocks == []


def test_a_name_another_template_has_in_any_case_is_refused_and_nothing_changes():
    create(name="Reformas")
    other = create(name="Obras")
    with pytest.raises(Conflict) as refused:
        update(other, name="REFORMAS")
    assert (refused.value.code, set(refused.value.fields)) == ("invoice.template_exists", {"name"})
    with pytest.raises(Conflict) as refused:
        create(name="obras")
    assert refused.value.code == "invoice.template_exists"
    assert listed() == [("Obras", False), ("Reformas", False)]


def test_a_template_changes_only_the_case_of_its_own_name():
    saved = create(name="Reformas")
    update(saved, name="REFORMAS")
    assert listed() == [("REFORMAS", False)]
    assert [event["name"] for event in events(SAVED)] == ["Reformas", "REFORMAS"]


def test_a_template_needs_its_name():
    with pytest.raises(ValidationError) as refused:
        create(color="#aa3300")
    assert fields(refused.value) == {"name"}
    with pytest.raises(ValidationError) as refused:
        create(name="   ")
    assert fields(refused.value) == {"name"}
    saved = create(name="Reformas")
    with pytest.raises(ValidationError) as refused:
        update(saved, name="   ")
    assert fields(refused.value) == {"name"}
    assert listed() == [("Reformas", False)]


@pytest.mark.parametrize("color", ["red", "#0091c", "0091ce", "#0091cg", "#0091ce0"])
def test_a_colour_that_is_no_rrggbb_is_refused(color):
    with pytest.raises(ValidationError) as refused:
        create(name="Reformas", color=color)
    assert fields(refused.value) == {"color"}


def test_a_block_without_its_text_is_refused():
    with pytest.raises(ValidationError) as refused:
        create(name="Reformas", blocks=[{"kind": "text", "title": "Conditions", "body": ""}])
    assert fields(refused.value) == {"blocks.0.body"}


def test_a_template_that_does_not_exist_is_not_found():
    saved = create(name="Reformas")
    DocumentTemplate.objects.filter(pk=saved.id).delete()
    for name, data in (
        ("invoice.template.get", {}),
        ("invoice.template.update", {"name": "Obras"}),
        ("invoice.template.delete", {}),
    ):
        with pytest.raises(NotFound) as missing:
            run(name, {"template_id": str(saved.id), **data})
        assert missing.value.code == "invoice.template_not_found"


def test_a_deleted_template_is_gone_and_says_so():
    saved = create(name="Reformas", is_default=True)
    gone = run("invoice.template.delete", {"template_id": str(saved.id)})
    assert (gone.id, gone.name) == (saved.id, "Reformas")
    assert listed() == []
    assert events(DELETED) == [{"template_id": str(saved.id), "name": "Reformas"}]


@pytest.mark.parametrize("role", ["hub_owner", "hub_admin", "hub_manager"])
def test_whoever_keeps_the_numbering_makes_changes_and_deletes_templates(role):
    saved = create(ctx_for(role), name="Reformas")
    update(saved, ctx_for(role), color="#aa3300")
    run("invoice.template.delete", {"template_id": str(saved.id)}, ctx_for(role))
    assert listed() == []


def test_an_employee_reads_the_templates_but_neither_makes_changes_nor_deletes_them():
    saved = create(name="Reformas")
    employee = ctx_for("hub_employee")
    assert listed(employee) == [("Reformas", False)]
    assert read(saved, employee).name == "Reformas"
    with pytest.raises(PermissionDenied):
        create(employee, name="Obras")
    with pytest.raises(PermissionDenied):
        update(saved, employee, name="Obras")
    with pytest.raises(PermissionDenied):
        run("invoice.template.delete", {"template_id": str(saved.id)}, employee)


def test_the_accountant_does_not_read_the_templates():
    with pytest.raises(PermissionDenied):
        listed(ctx_for("hub_accountant"))


def test_each_business_keeps_its_own_templates(hub_b):
    saved = create(name="Reformas", is_default=True)
    with use_hub(hub_b):
        other = ctx_for(scope=B)
        assert listed(other) == []
        create(other, name="Bodas", is_default=True)
        with pytest.raises(NotFound):
            read(saved, other)
        assert listed(other) == [("Bodas", True)]
    assert listed() == [("Reformas", True)]
