"""The fields a business adds to its records (BASE-F145): which records take them, and creating, changing, listing and
deleting one, which takes its values off every record."""

from dataclasses import replace

import pytest
from django.apps import apps
from django.utils import timezone
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload, NotFound, PermissionDenied
from live.models import OutboxEvent
from live.operations import get

from base import custom_fields, events
from base.api.custom_fields import router
from base.models.custom_fields import CustomField
from base.permissions import permissions_of_role
from base.queries.custom_fields import fields_of
from base.tenancy.tests.business import A, HUB_DB, in_business_a
from base.tests.routes import bound_routes
from base.tests.custom_field_cards import ENTITY, card, custom_field, values

__all__ = ["in_business_a"]

pytestmark = HUB_DB


def run(name: str, role: str = "hub_manager", /, *, without: frozenset[str] = frozenset(), **data):
    op = get(f"base.record_field.{name}")
    ctx = OperationContext(scope=A, actor="tester", permissions=permissions_of_role(role) - without, language="en")
    return op(ctx, op.input(**data))


def told() -> list[tuple]:
    return list(OutboxEvent.objects.values_list("name", "payload"))


def refused(error) -> tuple:
    return error.status, error.code, {name: str(text) for name, text in (error.fields or {}).items()}


# ── Which records take them ──


def test_the_records_of_the_apps_that_declare_them_are_offered_by_what_their_screen_calls_them():
    offered = [(row.entity, row.label) for row in run("entities").entities]
    assert offered == [(name, str(entity.label)) for name, entity in custom_fields.declared().items()]
    assert (ENTITY, "Customers") in offered


def test_every_declared_record_is_a_model_with_custom_data_and_an_operation_that_takes_its_values():
    for name, entity in custom_fields.declared().items():
        model = apps.get_model(name)
        assert custom_fields.entity_of(model) == name
        assert model._meta.get_field("custom_data")
        for column in entity.known_by:
            assert model._meta.get_field(column)
        if entity.update:
            assert "field_values" in get(entity.update).input.model_fields


@pytest.fixture
def for_whoever_merges(monkeypatch):
    """The cards' fields ask for a permission of their own."""
    config = apps.get_app_config("customer")
    [entity] = config.custom_field_entities
    monkeypatch.setattr(config, "custom_field_entities", (replace(entity, permission="customer.merge"),))


def test_the_fields_of_records_that_ask_for_a_permission_are_hidden_from_whoever_lacks_it(for_whoever_merges):
    pet = custom_field("Pet")
    without = frozenset({"customer.merge"})
    assert [row.name for row in run("list").rows] == ["Pet"]
    assert run("list", without=without).rows == []
    assert ENTITY not in [row.entity for row in run("entities", without=without).entities]
    with pytest.raises(NotFound):
        run("detail", without=without, id=pet.id)
    with pytest.raises(InvalidPayload) as error:
        run("create", without=without, entity=ENTITY, name="Size")
    assert error.value.code == "base.record_field_entity_unknown"


def test_an_app_turned_off_keeps_its_fields_out_of_sight(monkeypatch):
    custom_field("Pet")
    monkeypatch.setattr("base.queries.custom_fields.active_apps", lambda scope: frozenset({"base"}))
    assert (run("entities").entities, run("list").rows) == ([], [])


# ── Creating, changing and listing ──


def test_a_field_is_created_changed_and_told():
    size = run("create", entity=ENTITY, name="Size", field_type="select", options=[" S ", "M", "M", ""], is_required=True)
    assert (size.entity, size.name, size.options, size.is_required, size.is_active) == (ENTITY, "Size", ["S", "M"], True, True)

    changed = run("update", field="size", name="Shirt size", options=["S", "L"], is_required=False, sort_order=3)
    assert (changed.id, changed.name, changed.options, changed.is_required, changed.sort_order) == (size.id, "Shirt size", ["S", "L"], False, 3)
    run("update", id=size.id, name="Shirt size")

    payload = {"id": str(size.id), "entity": ENTITY}
    assert told() == [(events.CUSTOM_FIELD_CREATED, payload), (events.CUSTOM_FIELD_UPDATED, payload)]


def test_only_records_that_take_fields_get_one():
    with pytest.raises(InvalidPayload) as error:
        run("create", entity="customer.activity", name="Pet")
    assert refused(error.value) == (
        422, "base.record_field_entity_unknown", {"entity": "These records take no custom fields."},
    )


def test_two_active_fields_of_the_same_records_never_share_a_name():
    custom_field("Pet")
    other = CustomField.objects.create(entity="inventory.product", name="Pet")
    size = custom_field("Size")
    for attempt in (lambda: run("create", entity=ENTITY, name="pet"), lambda: run("update", id=size.id, name="PET")):
        with pytest.raises(Conflict) as error:
            attempt()
        assert refused(error.value) == (
            409,
            "base.record_field_name_taken",
            {"name": "There is already a field with that name. Choose another name."},
        )
    assert CustomField.objects.filter(pk=other.pk).exists()


def test_a_select_needs_its_options():
    with pytest.raises(ValueError, match="Add at least one option"):
        run("create", entity=ENTITY, name="Size", field_type="select")
    pet = custom_field("Pet")
    with pytest.raises(InvalidPayload) as error:
        run("update", id=pet.id, field_type="select")
    assert refused(error.value) == (422, "invalid_payload", {"options": "Add at least one option."})


def test_the_type_changes_only_while_no_record_has_a_value():
    size = custom_field("Size", field_type="select", options=["S"])
    assert run("update", id=size.id, field_type="text").options == []
    card(kept={size: "S"}, deleted_at=timezone.now())
    with pytest.raises(Conflict) as error:
        run("update", id=size.id, field_type="number")
    assert refused(error.value) == (
        409,
        "base.record_field_has_values",
        {"field_type": "This field already has values: its type cannot change."},
    )


def test_the_list_and_its_filters():
    custom_field("Allergies", is_required=True)
    custom_field("Hair", field_type="select", options=["Short"], sort_order=1)
    custom_field("Old", is_active=False)

    def names(**filters) -> list[str]:
        return [row.name for row in run("list", **filters).rows]

    assert names() == ["Allergies", "Hair", "Old"]
    assert names(sort="name", descending=True) == ["Old", "Hair", "Allergies"]
    assert names(field_type="select") == names(search="hai") == ["Hair"]
    assert names(is_required=True) == ["Allergies"]
    assert names(is_active=False) == ["Old"]
    assert (names(entity=ENTITY), names(entity="inventory.product")) == (names(), [])
    page = run("list", limit=1, offset=1)
    assert ([row.name for row in page.rows], page.total) == (["Hair"], 3)


def test_a_field_said_by_its_name_is_the_active_one_and_several_are_refused():
    custom_field("Pet", is_active=False)
    with_that_name = custom_field("pet")
    assert run("find", field="PET").id == with_that_name.id
    custom_field("Size", is_active=False)
    custom_field("size", is_active=False)
    with pytest.raises(Conflict) as error:
        run("find", field="size")
    assert error.value.code == "base.record_field_ambiguous"
    with pytest.raises(NotFound) as gone:
        run("detail", field="Garden")
    assert gone.value.code == "base.record_field_unavailable"


def test_an_employee_reads_the_fields_and_changes_none():
    pet = custom_field("Pet")
    assert run("detail", "hub_employee", id=pet.id).name == "Pet"
    for attempt in (
        lambda: run("create", "hub_employee", entity=ENTITY, name="Size"),
        lambda: run("update", "hub_employee", id=pet.id, name="Dog"),
        lambda: run("delete", "hub_employee", id=pet.id),
    ):
        with pytest.raises(PermissionDenied):
            attempt()


# ── Over HTTP ──

CUSTOM_FIELD_ROUTES = [
    ("GET", "/custom-fields/entities", "base.record_field.entities"),
    ("GET", "/custom-fields", "base.record_field.list"),
    ("GET", "/custom-fields/detail", "base.record_field.detail"),
    ("POST", "/custom-fields", "base.record_field.create"),
    ("POST", "/custom-fields/update", "base.record_field.update"),
    ("POST", "/custom-fields/delete", "base.record_field.delete"),
]


@pytest.mark.parametrize(("method", "path", "operation"), CUSTOM_FIELD_ROUTES)
def test_the_routes_are_bound_to_their_operations(method, path, operation):
    assert (method, path, operation) in bound_routes(router)


# ── Its values ──


def test_a_new_name_loses_no_value():
    pet = custom_field("Pet")
    ana = card(kept={pet: "Luna"})
    run("update", id=pet.id, name="Dog")
    assert values(ana) == {"Dog": "Luna"}


def test_deleting_a_field_takes_its_values_and_no_other_from_every_record_a_deleted_one_too():
    pet, size = custom_field("Pet"), custom_field("Size")
    ana = card(kept={pet: "Luna", size: "M"})
    gone = card("Gone", {pet: "Rex"}, deleted_at=timezone.now())
    assert run("delete", id=pet.id).id == pet.id
    assert (values(ana), values(gone)) == ({"Size": "M"}, {})
    assert told() == [(events.CUSTOM_FIELD_DELETED, {"id": str(pet.id), "entity": ENTITY})]


# ── Their order ──


def test_a_new_record_and_one_being_edited_give_the_fields_in_the_same_order_by_place_and_then_by_name():
    for name, place in (("Taquilla", 0), ("Carnet", 0), ("Altura", 1)):
        custom_field(name, sort_order=place)
    shown = ["Carnet", "Taquilla", "Altura"]

    asked = {"entity": ENTITY, "is_active": True, "sort": "sort_order"}
    assert [row.name for row in run("list", **asked).rows] == shown
    assert [field.name for field in fields_of(card())] == shown
    assert [row.name for row in run("list", **asked, descending=True).rows] == shown[::-1]


def test_the_fields_any_other_column_leaves_tied_keep_their_order_on_the_record():
    for name, place in (("Taquilla", 1), ("Carnet", 1), ("Zapato", 0)):
        custom_field(name, sort_order=place)
    assert [row.name for row in run("list", sort="field_type").rows] == ["Zapato", "Carnet", "Taquilla"]
