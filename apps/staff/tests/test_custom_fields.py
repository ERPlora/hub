"""The business's own fields on a staff member's record (STAFF-F01, F02): given when it is created or edited, searched
and filtered in the directory, and only for whoever manages the records: nobody else reads, finds or writes them."""

import pytest
from live.errors import InvalidPayload, PermissionDenied
from live.live_registry import live_registry

from apps.staff import events
from apps.staff.models import Member
from apps.staff.tests.conftest import HUB_DB, ctx_for, in_business_a, make_member, outbox
from apps.staff.tests.test_assistant_card_records import shown
from base.events import CUSTOM_FIELD_EVENTS
from base.models.custom_fields import CustomField
from base.tests.blueprint_round_trip import app_report, call, ctx, data_of, exported, loaded_back

__all__ = ["ctx", "in_business_a"]
pytestmark = HUB_DB

EMPLOYEE = "hub_employee"


def field(name: str, **more) -> CustomField:
    return CustomField.objects.create(entity="staff.member", name=name, **more)


def sent(**values) -> list[dict]:
    fields = {field.name: field.id for field in CustomField.objects.all()}
    return [{"field_id": fields[name], "value": value} for name, value in values.items()]


def kept(row) -> dict[str, str]:
    return {field.name: field.value for field in row.custom_fields}


def test_a_record_is_created_and_edited_with_the_values_its_form_gives(ctx):
    field("Locker")
    field("Shirt", field_type="select", options=["S", "M"])
    made = call(ctx, "staff.member.create", first_name="Ana", last_name="López", field_values=sent(Shirt="M"))
    assert kept(made) == {"Locker": "", "Shirt": "M"}
    changed = call(ctx, "staff.member.update", id=made.id, field_values=sent(Locker="12"))
    assert kept(changed) == kept(call(ctx, "staff.member.detail", id=made.id)) == {"Locker": "12", "Shirt": "M"}
    call(ctx, "staff.member.update", id=made.id, field_values=sent(Locker="12"))
    assert [name for name, _scope, _payload in outbox()].count(events.MEMBER_UPDATED) == 1
    assert kept(call(ctx, "staff.member.deactivate", id=made.id)) == {"Locker": "12", "Shirt": "M"}


def test_a_required_field_is_asked_by_the_form_only_and_a_refusal_changes_nothing(ctx):
    locker = field("Locker", is_required=True)
    ana = make_member()
    for name, asked in (("create", {"first_name": "Bea", "last_name": "Ruiz"}), ("update", {"id": ana.id, "first_name": "Eva"})):
        with pytest.raises(InvalidPayload) as refused:
            call(ctx, f"staff.member.{name}", **asked, field_values=[])
        assert list(refused.value.fields) == [f"field_values.{locker.id}"]
    assert [member.first_name for member in Member.objects.all()] == ["Ana"]
    assert call(ctx, "staff.member.create", first_name="Bea", last_name="Ruiz").first_name == "Bea"


def test_the_directory_and_the_pay_find_and_narrow_by_them_and_each_row_brings_its_values(ctx):
    locker = field("Locker")
    keys = field("Keys", field_type="boolean")
    make_member("Ana", custom_data={str(locker.id): "Señal"})
    make_member("Bea", custom_data={str(keys.id): "true"})
    for name, people in (("staff.member.list", "first_name"), ("staff.member.compensation", "full_name")):
        def found(name=name, people=people, **asked) -> list[str]:
            return [getattr(row, people).split()[0] for row in call(ctx, name, **asked).rows]

        assert (found(search="senal"), found(search="bea"), found(field_filters=[f"{keys.id}:true"])) == (["Ana"], ["Bea"], ["Bea"])
    rows = call(ctx, "staff.member.list").rows
    assert [row.field_values for row in rows] == [{str(locker.id): "Señal"}, {str(keys.id): "true"}]


def test_whoever_does_not_manage_the_records_neither_reads_nor_finds_them():
    locker = field("Locker")
    ana = make_member(custom_data={str(locker.id): "Secret"})
    employee = ctx_for(EMPLOYEE)
    assert kept(call(employee, "staff.member.detail", id=ana.id)) == {}
    [row] = call(employee, "staff.member.list").rows
    assert row.field_values == {}
    assert call(employee, "staff.member.list", search="secret").rows == []
    assert call(employee, "base.record_field.list").rows == []


def test_whoever_only_adds_people_does_not_write_them():
    field("Locker")
    adder = ctx_for(permissions={"staff.view", "staff.add_member"})
    with pytest.raises(PermissionDenied):
        call(adder, "staff.member.create", first_name="Ana", last_name="López", field_values=sent(Locker="1"))
    assert kept(call(adder, "staff.member.create", first_name="Ana", last_name="López")) == {}


def test_ones_own_record_does_not_show_them(make_user):
    locker = field("Locker")
    user = make_user()
    make_member(user_id=user.person.pk, custom_data={str(locker.id): "12"})
    mine = call(ctx_for(actor=user), "staff.member.mine").member.model_dump()
    assert not {"custom_fields", "field_values", "custom_data"} & set(mine)


def test_an_open_record_follows_the_fields():
    assert all("staff.member.detail" in live_registry.affected([event]) for event in CUSTOM_FIELD_EVENTS)


def test_the_assistants_card_says_each_value_by_the_name_of_its_field():
    keys = field("Keys", field_type="boolean")
    ana = make_member()
    values = [{"field_id": str(keys.id), "value": "true"}]
    for name, more in (("update", {"id": str(ana.id)}), ("create", {"first_name": "Bea", "last_name": "Ruiz"})):
        said = shown(f"staff.member.{name}", {**more, "field_values": values})
        assert said["field_values"] == [{"field_id": "Keys", "value": "Yes"}]


def test_the_fields_travel_in_a_copy_and_the_people_with_their_values_do_not(ctx):
    locker = field("Locker")
    make_member(custom_data={str(locker.id): "Secret"})
    file = exported(ctx, ["staff"])
    assert "Secret" not in str(data_of(ctx, ["staff"]))
    call(ctx, "base.record_field.delete", id=locker.id)
    parts = {part["key"]: part["created"] for part in app_report(loaded_back(ctx, file), "staff")["datasets"]}
    assert parts["staff.member_field"] == 1
