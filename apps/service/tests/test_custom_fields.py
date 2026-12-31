"""The business's own fields on a service (SERVICE-F01, F02): given when it is created or edited, searched and filtered in
the list, and carried by a backup. The till, the diary and the public booking never read them."""

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live.errors import InvalidPayload
from live.live_registry import live_registry
from live.operations import get

from apps.service import events as service_events
from apps.service.models.catalog import Service
from apps.service.tests.conftest import HUB_DB, ctx_for, events, in_business_a, make_category, make_service, names, tax
from base import assistant
from base.events import CUSTOM_FIELD_EVENTS
from base.models.custom_fields import CustomField
from base.tenancy.context import current_alias
from base.tests.blueprint_round_trip import app_report, call, ctx, exported, loaded_back

__all__ = ["ctx", "in_business_a", "tax"]
pytestmark = HUB_DB


def field(name: str, **more) -> CustomField:
    return CustomField.objects.create(entity="service.service", name=name, **more)


def sent(**values) -> list[dict]:
    fields = {field.name: field.id for field in CustomField.objects.all()}
    return [{"field_id": fields[name], "value": value} for name, value in values.items()]


def kept(row) -> dict[str, str]:
    return {field.name: field.value for field in row.custom_fields}


def test_a_service_is_created_and_edited_with_the_values_its_form_gives(ctx, tax):
    field("Formula")
    field("Room", field_type="select", options=["A", "B"])
    made = call(ctx, "service.service.create", name="Colour", price=4500, tax_category_key=tax.key, field_values=sent(Room="B"))
    assert kept(made) == {"Formula": "", "Room": "B"}
    changed = call(ctx, "service.service.update", id=made.id, field_values=sent(Formula="7.1"))
    assert kept(changed) == kept(call(ctx, "service.service.get", id=made.id)) == {"Formula": "7.1", "Room": "B"}
    call(ctx, "service.service.update", id=made.id, field_values=sent(Formula="7.1"))
    assert events().count(service_events.SERVICE_UPDATED) == 1


def test_a_required_field_is_asked_by_the_form_only_and_a_refusal_changes_nothing(ctx, tax):
    formula = field("Formula", is_required=True)
    cut = make_service("Cut", tax=tax)
    new = {"name": "Colour", "price": 1, "tax_category_key": tax.key}
    for name, asked in (("create", new), ("update", {"id": cut.id, "name": "Other"})):
        with pytest.raises(InvalidPayload) as refused:
            call(ctx, f"service.service.{name}", **asked, field_values=[])
        assert list(refused.value.fields) == [f"field_values.{formula.id}"]
    assert [service.name for service in Service.objects.all()] == ["Cut"]
    assert call(ctx, "service.service.create", **new).name == "Colour"
    assert call(ctx, "service.service.bulk_create", services=[new | {"name": "Beard"}]).created == 1


def test_the_field_is_held_before_the_service(ctx, tax):
    field("Formula")
    cut = make_service("Cut", tax=tax)
    with CaptureQueriesContext(connections[current_alias()]) as queries:
        call(ctx, "service.service.update", id=cut.id, field_values=sent(Formula="7.1"))
    held = [query["sql"] for query in queries.captured_queries if "FOR UPDATE" in query["sql"]]
    assert ["base_customfield" in held[0], "service_service" in held[1]] == [True, True]


def test_the_list_finds_and_narrows_by_them_and_each_row_brings_its_values(ctx, tax):
    formula = field("Formula")
    patch = field("Patch test", field_type="boolean")
    make_service("Colour", tax=tax, custom_data={str(formula.id): "Rubí"})
    make_service("Cut", tax=tax, custom_data={str(patch.id): "true"})

    def listed(**asked):
        return call(ctx, "service.service.list", **asked)

    assert (names(listed(search="rubi")), names(listed(search="cut"))) == (["Colour"], ["Cut"])
    assert names(listed(field_filters=[f"{patch.id}:true"])) == ["Cut"]
    assert [row.field_values for row in listed().rows] == [{str(formula.id): "Rubí"}, {str(patch.id): "true"}]


def test_what_the_till_and_the_diary_read_carries_none(ctx, tax):
    formula = field("Formula")
    make_service("Colour", tax=tax, custom_data={str(formula.id): "7.1"})
    [sold] = call(ctx, "service.service.list_for_sale").rows
    assert not {"custom_fields", "field_values", "custom_data"} & set(sold.model_dump())


def test_an_open_form_follows_the_fields():
    assert all("service.service.get" in live_registry.affected([event]) for event in CUSTOM_FIELD_EVENTS)


def test_the_assistants_card_says_each_value_by_the_name_of_its_field(tax):
    patch = field("Patch test", field_type="boolean")
    cut = make_service("Cut", tax=tax)
    values = [{"field_id": str(patch.id), "value": "true"}]
    for name, more in (("update", {"id": str(cut.id)}), ("create", {"name": "Colour", "price": 1})):
        card = assistant.cards.card(get(f"service.service.{name}"), {**more, "field_values": values}, "en", ctx_for())
        [said] = [datum["value"] for datum in card["fields"] if datum["name"] == "field_values"]
        assert said == [{"field_id": "Patch test", "value": "Yes"}]


def test_a_backup_brings_each_value_back_with_its_service_told_by_its_name_and_category(ctx, tax):
    field("Formula", is_required=True)
    hair, beard = make_category("Hair"), make_category("Beard")
    for category, value in ((hair, "7.1"), (beard, "3.0")):
        call(ctx, "service.service.create", name="Colour", price=1, tax_category_key=tax.key, category_id=category.id,
             field_values=sent(Formula=value))  # fmt: skip
    gone = call(ctx, "service.service.create", name="Old", price=1, tax_category_key=tax.key, field_values=sent(Formula="1.0"))
    call(ctx, "service.service.archive", id=gone.id)
    file = exported(ctx, ["service"])
    call(ctx, "base.record_field.delete", id=CustomField.objects.get().id)

    report = loaded_back(ctx, file)

    part = next(part for part in app_report(report, "service")["datasets"] if part["key"] == "service.service_field_value")
    assert (part["created"], part["failed"]) == (2, 0)
    back = {row.category_name: kept(call(ctx, "service.service.get", id=row.id)) for row in call(ctx, "service.service.list").rows}
    assert back == {"Hair": {"Formula": "7.1"}, "Beard": {"Formula": "3.0"}}
