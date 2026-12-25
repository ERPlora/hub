"""The groups and tags each live card is in, with the card and each of them by name: what a backup of the business
carries of who is in each group. Only who may export the customers reads it."""

import pytest
from django.utils import timezone
from live.context import Scope
from live.errors import PermissionDenied

from apps.customer.models import CustomerGroup, CustomerTag
from apps.customer.schemas.fields import PageIn
from base.tenancy.context import use_hub

from .conftest import HUB_DB, card, run

pytestmark = HUB_DB


def rows(page) -> list[tuple]:
    return [(row.customer, row.phone, row.email, row.tax_id, row.groups, row.tags) for row in page.rows]


def test_each_card_comes_with_its_active_groups_and_tags_by_name_only_live_cards_that_have_some():
    vip, freelancers = CustomerGroup.objects.create(name="VIP"), CustomerGroup.objects.create(name="Freelancers")
    old = CustomerGroup.objects.create(name="Old clients", is_active=False)
    allergic, retired = CustomerTag.objects.create(name="Allergic"), CustomerTag.objects.create(name="Retired", is_active=False)
    lucia = card("Lucía Pérez", phone="+34600111222")
    lucia.groups.add(vip, freelancers, old)
    lucia.tags.add(allergic, retired)
    ana = card("Ana García", email="ana@example.com", tax_id="00000001R")
    ana.tags.add(allergic)
    card("Bea").groups.add(old)
    card("Gone", deleted_at=timezone.now()).groups.add(vip)
    card("Carla")

    page = run("customer.membership.list", PageIn())

    assert rows(page) == [
        ("Ana García", "", "ana@example.com", "00000001R", [], ["Allergic"]),
        ("Lucía Pérez", "+34600111222", "", "", ["Freelancers", "VIP"], ["Allergic"]),
    ]
    assert page.total == 2


def test_the_cards_are_read_page_by_page_each_once():
    tagged = CustomerTag.objects.create(name="Regular")
    for name in ("Ana", "Bea", "Carla"):
        card(name).tags.add(tagged)

    pages = [run("customer.membership.list", PageIn(limit=2, offset=offset)) for offset in (0, 2)]

    assert [[row.customer for row in page.rows] for page in pages] == [["Ana", "Bea"], ["Carla"]]
    assert {page.total for page in pages} == {3}


def test_only_who_may_export_the_customers_reads_who_is_in_each_group():
    card("Ana").groups.add(CustomerGroup.objects.create(name="VIP"))

    assert run("customer.membership.list", PageIn(), role="hub_manager").total == 1
    with pytest.raises(PermissionDenied):
        run("customer.membership.list", PageIn(), role="hub_employee")


def test_each_business_reads_only_who_is_in_its_own_groups(hub_a, hub_b):
    """Each business in its own database, as production: a card of A in A's group is nowhere in B."""
    with use_hub(hub_a):
        card("Lucía Pérez").groups.add(CustomerGroup.objects.create(name="VIP"))
        assert run("customer.membership.list", PageIn(), scope=Scope("host", hub_a.slug)).total == 1  # positive control
    with use_hub(hub_b):
        assert run("customer.membership.list", PageIn(), scope=Scope("host", hub_b.slug)).total == 0
