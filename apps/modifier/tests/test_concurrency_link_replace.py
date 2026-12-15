"""What a group applies to, replaced while someone else touches it: real sessions in threads, real row locks.

Replacing it locks the group's row first, so two replacements of one group wait for each other and the one that
comes second finds what the first one left: what stays is exactly the lists of the last. Each product or category it
names is held until its COMMIT, as applying one does: Inventory's deletion at the same time waits for it, and its
notice later lets the link go; one already being deleted when the replacement reads it is not found, as one deleted
before, and nothing of the group changes.
"""

import pytest
from live.errors import OperationError
from live.models import OutboxEvent

from apps.inventory.models import Category, Product
from apps.inventory.tests.test_concurrency import attempt, deleted_in_flight
from apps.modifier.models import ModifierLink
from base.tenancy.tests.concurrency import at_once, meanwhile

from .conftest import HUB_DB_COMMITTED, ctx_with, run

#: Several sessions of the business at once, each committing: its plan has room for them all.
pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("plan_with_room")]

READS_THE_GROUP = 'FROM "modifier_modifiergroup"'
WRITES_A_LINK = 'INSERT INTO "modifier_modifierlink"'


@pytest.fixture
def menu():
    sauces = run("modifier.group.create", {"name": "Sauces"})
    burger = Product.objects.create(name="Burger", sku="BUR", price=800)
    fries = Product.objects.create(name="Fries", sku="FRI", price=300)
    mains = Category.objects.create(name="Mains", slug="mains")
    return sauces, burger, fries, mains


def replace(group, *products, categories=()):
    return run(
        "modifier.link.replace",
        {
            "group_id": str(group.id),
            "product_ids": [str(product.id) for product in products],
            "category_ids": [str(category.id) for category in categories],
        },
    )


def applied_to(group) -> set[str]:
    return {
        (link.product or link.category).name
        for link in ModifierLink.objects.filter(group_id=group.id).select_related("product", "category")
    }


def test_a_replacement_that_comes_second_waits_and_leaves_exactly_its_lists(menu):
    sauces, burger, fries, _ = menu

    def reads_the_group(sql: str) -> bool:
        return sql.lstrip().upper().startswith("SELECT") and READS_THE_GROUP in sql

    # The second one starts once the first has read (and locked) the group.
    with meanwhile(reads_the_group, lambda: replace(sauces, fries)) as second:
        replace(sauces, burger)
    assert not isinstance(second[0], Exception), second[0]
    # The second one read what the first one committed: the burger let go, the fries applied.
    assert applied_to(sauces) == {"Fries"}


def test_two_replacements_of_a_group_at_once_never_leave_both(menu):
    sauces, burger, fries, mains = menu
    for _ in range(5):
        replace(sauces)
        results = at_once(lambda: replace(sauces, burger), lambda: replace(sauces, fries, categories=[mains]))
        assert all(not isinstance(result, Exception) for result in results), results
        assert applied_to(sauces) in ({"Burger"}, {"Fries", "Mains"})


def test_a_product_deleted_while_a_replacement_holds_it_waits_and_its_notice_lets_the_link_go(menu):
    sauces, burger, _, _ = menu

    def writes_a_link(sql: str) -> bool:
        return sql.lstrip().startswith(WRITES_A_LINK)

    with meanwhile(writes_a_link, lambda: run("inventory.product.delete", {"id": str(burger.id)})) as deletion:
        replace(sauces, burger)
    assert not isinstance(deletion[0], Exception), deletion[0]
    # The deletion waited for the replacement's COMMIT: the link was made before the product was deleted.
    order = list(
        OutboxEvent.objects.filter(name__in=("modifier.link.attached", "inventory.product.deleted"))
        .order_by("created_at", "id")
        .values_list("name", flat=True)
    )
    assert order == ["modifier.link.attached", "inventory.product.deleted"]
    # Inventory's notice lets it go, as for any product deleted (MODIFIER-F09).
    run("modifier.link.drop_product", {"id": str(burger.id)}, ctx=ctx_with("modifier.system"))
    assert applied_to(sauces) == set()


@pytest.mark.parametrize("target", ["product", "category"])
def test_a_replacement_naming_what_is_being_deleted_is_not_found_and_changes_nothing(menu, target):
    sauces, burger, fries, mains = menu
    replace(sauces, fries)
    gone = burger if target == "product" else mains
    with deleted_in_flight(gone, "operation") as deletions:
        outcome = attempt(lambda: replace(sauces, *([burger] if target == "product" else []), categories=[mains]))
    assert deletions == ["ok"]
    assert isinstance(outcome, OperationError), outcome
    assert (outcome.status, outcome.code) == (404, "not_found")
    assert applied_to(sauces) == {"Fries"}
    assert not OutboxEvent.objects.filter(name="modifier.link.detached").exists()
