"""Every value the records keep in the business's own fields, with what tells each record (``base.custom_field.values``):
what a blueprint carries of them."""

import pytest
from django.utils import timezone
from live.context import OperationContext
from live.errors import PermissionDenied
from live.operations import get

from base.permissions import permissions_of_role
from base.tenancy.tests.business import A, HUB_DB, in_business_a
from base.tests.custom_field_cards import ENTITY, card, custom_field

__all__ = ["in_business_a"]

pytestmark = HUB_DB


def read(role: str = "hub_admin", entity: str = ENTITY, **page):
    op = get("base.custom_field.values")
    return op(OperationContext(scope=A, actor="tester", permissions=permissions_of_role(role), language="en"), op.input(entity=entity, **page))


def test_each_value_comes_with_its_record_and_its_field_by_name_only_of_live_records_and_active_fields():
    allergies, size = custom_field("Allergies", sort_order=2), custom_field("Shoe size", sort_order=1)
    old = custom_field("Old field", is_active=False)
    card("Lucía Pérez", {allergies: "Nuts", size: "38", old: "x"}, phone="+34600111222", tax_id="00000001R")
    card("Gone", {size: "40"}, deleted_at=timezone.now())

    page = read()

    lucia = {"name": "Lucía Pérez", "phone": "+34600111222", "email": "", "tax_id": "00000001R"}
    assert [(row.record, row.field, row.value) for row in page.rows] == [
        (lucia, "Shoe size", "38"),
        (lucia, "Allergies", "Nuts"),
    ]
    assert page.total == 2


def test_a_page_may_start_and_end_in_the_middle_of_a_record():
    fields = [custom_field(name, sort_order=order) for order, name in enumerate("ABC")]
    for name in ("Bea", "Ana"):
        card(name, {field: f"{name} {field.name}" for field in fields})

    pages = [read(limit=2, offset=offset) for offset in (0, 2, 4, 6)]

    assert [[row.value for row in page.rows] for page in pages] == [
        ["Ana A", "Ana B"], ["Ana C", "Bea A"], ["Bea B", "Bea C"], [],
    ]  # fmt: skip
    assert {page.total for page in pages} == {6}


@pytest.mark.parametrize("entity", [ENTITY, "customer.activity"])
def test_records_without_fields_have_no_values(entity):
    card()
    assert (read(entity=entity).rows, read(entity=entity).total) == ([], 0)


def test_only_whoever_runs_the_business_reads_them_all():
    with pytest.raises(PermissionDenied):
        read("hub_manager")
