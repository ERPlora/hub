"""Input and output schemas of the customer app: what the API, the live stream and the assistant accept.

Every field carries a description: the schemas are the JSON Schema of the assistant's tools.
"""

import inspect
import pkgutil
import re
import uuid
from datetime import date
from importlib import import_module

import pydantic
import pytest
from django.utils import translation
from ninja import Schema

from apps.customer import schemas
from apps.customer.schemas.activity import ActivityIn, NoteIn
from apps.customer.schemas.cards import CustomerIn, CustomerListIn, CustomerPatchIn
from apps.customer.schemas.consent import ConsentGrantIn, ConsentWithdrawIn
from apps.customer.schemas.custom_fields import FieldIn, FieldPatchIn
from apps.customer.schemas.fields import CustomerRefIn, PageIn
from apps.customer.schemas.groups import GroupIn, GroupPatchIn
from apps.customer.schemas.importing import ImportIn
from apps.customer.schemas.memberships import SetGroupsIn
from apps.customer.schemas.merging import MergeIn
from apps.customer.schemas.orders import OrderLinkIn
from apps.customer.schemas.purchases import PurchaseRecordIn
from apps.customer.schemas.tags import TagIn

ID = uuid.uuid7()


def invalid_fields(schema, **data):
    with pytest.raises(pydantic.ValidationError) as excinfo:
        schema(**data)
    return {
        ".".join(str(part) for part in error["loc"]) for error in excinfo.value.errors()
    }


def messages(schema, **data):
    with pytest.raises(pydantic.ValidationError) as excinfo, translation.override("en"):
        schema(**data)
    return [
        str(error["ctx"]["error"]) if "ctx" in error else error["msg"]
        for error in excinfo.value.errors()
    ]


def all_schemas():
    """Every schema of the package once. A ``Page[X]`` keeps the module of ``Page`` itself, not the one that names it."""
    modules = [import_module(f"{schemas.__name__}.{info.name}") for info in pkgutil.iter_modules(schemas.__path__)]
    return list(
        dict.fromkeys(
            value
            for module in modules
            for value in vars(module).values()
            if inspect.isclass(value)
            and issubclass(value, Schema)
            and value.__module__.startswith(f"{schemas.__name__}.")
        )
    )


def test_every_field_of_every_schema_has_a_description():
    missing = [
        f"{schema.__name__}.{name}"
        for schema in all_schemas()
        for name, field in schema.model_fields.items()
        if not field.description
    ]
    assert missing == []


# Pages


def test_page_defaults_and_limits():
    assert PageIn().model_dump() == {"limit": 50, "offset": 0}
    assert invalid_fields(PageIn, limit=0) == {"limit"}
    assert invalid_fields(PageIn, limit=101) == {"limit"}
    assert invalid_fields(PageIn, offset=-1) == {"offset"}


def test_customer_list_filters_and_sort():
    params = CustomerListIn()
    assert (params.sort, params.descending, params.search, params.limit) == (
        "name",
        False,
        None,
        50,
    )
    assert (
        CustomerListIn(sort="total_spent", descending=True, spent_min=1000).spent_min
        == 1000
    )
    assert invalid_fields(CustomerListIn, sort="password") == {"sort"}
    assert invalid_fields(CustomerListIn, lifecycle_stage="customer") == {
        "lifecycle_stage"
    }
    assert invalid_fields(CustomerListIn, spent_min=-1) == {"spent_min"}


# A customer: by id or by a human reference


def test_a_customer_is_named_by_its_id_or_by_its_name_phone_or_email():
    assert CustomerRefIn(id=ID).id == ID
    assert CustomerRefIn(customer=" Ana García ").customer == "Ana García"
    assert messages(CustomerRefIn) == [
        "Give the customer's id, or their name, phone or email."
    ]
    assert messages(CustomerRefIn, customer="   ") == [
        "Give the customer's id, or their name, phone or email."
    ]


def test_the_alta_needs_only_a_name():
    data = CustomerIn(name="  Ana  ")
    assert data.model_dump() == {
        "name": "Ana",
        "email": "",
        "phone": "",
        "tax_id": "",
        "company_name": "",
        "address": "",
        "city": "",
        "postal_code": "",
        "country": "",
        "avatar": "",
        "birthday": None,
        "anniversary": None,
        "source": "walk_in",
        "lifecycle_stage": "lead",
        "preferred_channel": "none",
        "notes": "",
    }


@pytest.mark.parametrize("name", ["", "   ", "x" * 201])
def test_the_name_is_1_to_200_characters(name):
    assert invalid_fields(CustomerIn, name=name) == {"name"}


def test_an_email_is_checked_and_trimmed():
    assert CustomerIn(name="Ana", email=" ana@example.com ").email == "ana@example.com"
    assert messages(CustomerIn, name="Ana", email="ana@") == ["Enter a valid email."]


def test_the_country_is_an_iso_code_in_any_case():
    assert CustomerIn(name="Ana", country=" es ").country == "ES"
    assert messages(CustomerIn, name="Ana", country="Spain") == [
        "Choose a country from the list."
    ]
    assert messages(CustomerIn, name="Ana", country="XX") == [
        "Choose a country from the list."
    ]


def test_choices_and_dates():
    data = CustomerIn(
        name="Ana", birthday="1990-05-04", lifecycle_stage="vip", source="whatsapp"
    )
    assert (data.birthday, data.lifecycle_stage, data.source) == (
        "1990-05-04",
        "vip",
        "whatsapp",
    )
    # A card the email inbox makes from a conversation came by email.
    assert CustomerIn(name="Ana", source="email").source == "email"
    assert invalid_fields(CustomerIn, name="Ana", preferred_channel="fax") == {
        "preferred_channel"
    }
    assert invalid_fields(CustomerIn, name="Ana", birthday="1990-02-31") == {"birthday"}


@pytest.mark.parametrize(
    ("sent", "kept"),
    [
        ("--03-14", "--03-14"),
        (" --02-29 ", "--02-29"),
        ("1990-03-14", "1990-03-14"),
        # How a separate copy of the business taken before the card kept its days as text gives them back.
        (date(1990, 3, 14), "1990-03-14"),
        ("", None),
        (None, None),
    ],
)
def test_a_birthday_or_an_anniversary_may_go_without_its_year(sent, kept):
    data = CustomerIn(name="Ana", birthday=sent, anniversary=sent)
    assert (data.birthday, data.anniversary) == (kept, kept)
    assert CustomerPatchIn(id=ID, birthday=sent).birthday == kept


@pytest.mark.parametrize("sent", ["--02-30", "--13-01", "1990-02-31", "03-14", "14/03", "14 de marzo", "--3-14", 314])
def test_a_day_that_does_not_exist_is_refused_as_any_wrong_date(sent):
    with pytest.raises(pydantic.ValidationError) as excinfo:
        CustomerIn(name="Ana", birthday=sent)
    assert [(error["loc"], error["type"]) for error in excinfo.value.errors()] == [(("birthday",), "date_parsing")]


def test_the_assistant_is_told_a_day_may_go_without_its_year():
    for schema in (CustomerIn, CustomerPatchIn):
        birthday = schema.model_json_schema()["properties"]["birthday"]
        branches = birthday["anyOf"]
        assert {"type": "string", "format": "date"} in branches
        assert {"type": "null"} in branches
        yearless = next(branch for branch in branches if "pattern" in branch)
        assert re.fullmatch(yearless["pattern"], "--03-14")
        assert not re.fullmatch(yearless["pattern"], "1990-03-14")


def test_an_imported_row_is_told_a_day_may_go_without_its_year():
    days = ImportIn.model_json_schema()["$defs"]["ImportRowIn"]["properties"]
    for field in ("birthday", "anniversary"):
        assert "--MM-DD" in days[field]["description"]


def test_a_patch_carries_only_what_was_sent():
    patch = CustomerPatchIn(id=ID, notes="", birthday=None)
    assert patch.model_dump(exclude_unset=True) == {
        "id": ID,
        "notes": "",
        "birthday": None,
    }
    assert invalid_fields(CustomerPatchIn, id=ID, name="") == {"name"}
    assert (
        CustomerPatchIn(
            customer="Ana", field_values=[{"field_id": ID, "value": " Látex "}]
        )
        .field_values[0]
        .value
        == "Látex"
    )


def test_import_rows_are_free_text_one_to_fifty():
    # Each row is checked on its own by the service: a bad row is skipped, never the whole block.
    assert (
        ImportIn(rows=[{"name": "", "email": "nope", "country": "Spain"}]).rows[0].email
        == "nope"
    )
    assert invalid_fields(ImportIn, rows=[]) == {"rows"}
    assert invalid_fields(ImportIn, rows=[{"name": "x"}] * 51) == {"rows"}


def test_groups_and_tags_by_id_or_by_name():
    data = SetGroupsIn(customer="Ana", groups=[" VIP "], group_ids=[ID])
    assert (data.groups, data.group_ids) == (["VIP"], [ID])
    assert SetGroupsIn(id=ID).model_dump() == {
        "id": ID,
        "customer": None,
        "group_ids": [],
        "groups": [],
    }


def test_merge_names_both_cards():
    assert MergeIn(id=ID, absorbed="ana garcia").absorbed == "ana garcia"
    assert messages(MergeIn, id=ID) == [
        "Give the duplicate's id, or its name, phone or email."
    ]


def test_a_note_is_1_to_5000_characters():
    assert (
        NoteIn(customer_id=ID, content=" Prefers mornings ").content
        == "Prefers mornings"
    )
    assert invalid_fields(NoteIn, customer_id=ID, content="  ") == {"content"}
    assert invalid_fields(NoteIn, customer_id=ID, content="x" * 5001) == {"content"}


def test_another_app_writes_activity_with_its_own_key_but_never_one_of_ours():
    assert (
        ActivityIn(customer_id=ID, kind="appointment.visit", title="Visit").kind
        == "appointment.visit"
    )
    assert invalid_fields(ActivityIn, customer_id=ID, kind="Visit!", title="Visit") == {
        "kind"
    }
    assert messages(ActivityIn, customer_id=ID, kind="erased", title="x") == [
        "That kind is the customer app's own: use another one."
    ]


def test_consent_needs_its_channel_and_nothing_else():
    grant = ConsentGrantIn(customer_id=ID, channel="email")
    assert (grant.purpose, grant.source, grant.occurred_at) == ("marketing", "counter", None)
    assert invalid_fields(ConsentGrantIn, customer_id=ID, channel="any") == {"channel"}
    assert ConsentWithdrawIn(customer_id=ID, channel="sms").reason == ""


def test_the_address_and_the_words_of_a_consent_are_never_the_callers():
    # The proof names the real contact and the business's own words: the server sets both (WORKBOOK F14).
    taken = ("contact_point", "notice_text", "notice_version")
    for schema in (ConsentGrantIn, ConsentWithdrawIn):
        assert set(taken).isdisjoint(schema.model_fields)
    sent = ConsentGrantIn(customer_id=ID, channel="email", contact_point="someone@else.com", notice_text="Whatever")
    assert set(taken).isdisjoint(sent.model_dump())


@pytest.mark.parametrize("schema", [GroupIn, GroupPatchIn, FieldIn, FieldPatchIn])
def test_an_order_beyond_the_columns_range_is_422_not_a_crash(schema):
    reference = {} if schema in (GroupIn, FieldIn) else {"id": ID}
    assert invalid_fields(schema, name="x", sort_order=2_147_483_648, **reference) == {"sort_order"}
    assert schema(name="x", sort_order=2_147_483_647, **reference).sort_order == 2_147_483_647


def test_a_purchase_beyond_the_columns_range_is_422():
    assert invalid_fields(PurchaseRecordIn, customer_id=ID, sale_id=ID, total=2**63) == {"total"}


def test_a_group_tag_and_field_name_is_trimmed():
    assert GroupIn(name=" VIP ").model_dump() == {
        "name": "VIP",
        "description": "",
        "color": "primary",
        "sort_order": 0,
    }
    assert TagIn(name=" Moroso ").name == "Moroso"
    assert GroupPatchIn(group="VIP", is_active=False).is_active is False
    assert messages(GroupPatchIn, is_active=False) == [
        "Give the group's id or its name."
    ]


def test_a_select_field_needs_its_options_and_the_others_drop_them():
    field = FieldIn(
        name="Hair", field_type="select", options=[" Short ", "Long", "Short"]
    )
    assert field.options == ["Short", "Long"]
    assert FieldIn(name="Allergies", options=["x"]).options == []
    assert messages(FieldIn, name="Hair", field_type="select", options=[]) == [
        "Add at least one option."
    ]


def test_an_order_link_without_customer_unlinks():
    assert OrderLinkIn(order_id=ID).model_dump() == {
        "order_id": ID,
        "customer_id": None,
        "customer": None,
    }


def test_a_purchase_is_in_whole_cents():
    assert PurchaseRecordIn(customer_id=ID, sale_id=ID, total=1250).currency == ""
    assert invalid_fields(PurchaseRecordIn, customer_id=ID, sale_id=ID, total=-1) == {
        "total"
    }
    assert invalid_fields(PurchaseRecordIn, customer_id=ID, sale_id=ID, total=12.5) == {
        "total"
    }
