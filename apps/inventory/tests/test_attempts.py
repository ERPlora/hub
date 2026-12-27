"""A write of Inventory sent twice by the same attempt (INVENTORY-F01, F06, F13, F15): the answer of the first was lost
on its way, and the window sends it again with its key. The retry gets what the first made and makes nothing else."""

import pytest
from live.errors import Conflict, NotFound
from live.models import OutboxEvent
from live.operations import get

from apps.inventory.models import Category, Product, StockMovement
from base.tests.sent_twice import sent_twice

from .conftest import HUB_DB, ctx_for, link, product

pytestmark = HUB_DB
KEY = "attempt-0190c5a0-0001"


def run(name: str, data: dict):
    operation = get(name)
    return operation(ctx_for(), operation.input.model_validate(data))


def recorded(name: str) -> int:
    return OutboxEvent.objects.filter(name=name).count()


def receive(*lines, **more):
    return run("inventory.stock.receive", {"items": list(lines), **more})


def write_off(item, **more):
    return run("inventory.stock.write_off", {"product_id": str(item.id), "qty": "2", "reason": "broken", **more})


def create(**more):
    return run("inventory.product.create", {"name": "Notebook", "price": 300, "tax_category_key": "product.general", **more})


def create_category(**more):
    return run("inventory.category.create", {"name": "Wines", **more})


def test_goods_received_again_by_the_same_attempt_come_in_once():
    book, pen = product("Book", stock=6), product("Pen", stock=1)
    lines = [{"product_id": str(book.id), "qty": "10", "unit_cost": 50}, {"product_id": str(pen.id), "qty": "4"}]
    first, again = sent_twice("inventory.stock.receive", lambda **key: receive(*lines, **key), KEY)
    assert [row.stock for row in first.rows] == [16, 5]
    assert [(row.id, row.stock) for row in again.rows] == [(book.id, 16), (pen.id, 5)]
    assert StockMovement.objects.count() == 2
    assert recorded("inventory.stock.changed") == 2


def test_a_reception_that_crosses_the_threshold_says_it_once_when_sent_again():
    book = product("Book", stock=6, low_stock_threshold=10, track_stock=True)
    for _ in range(2):
        receive({"product_id": str(book.id), "qty": "10"}, attempt_key=KEY)
    assert recorded("inventory.stock.threshold_crossed") == 1


def test_a_reception_without_a_key_or_with_another_is_another_reception():
    book = product("Book", stock=0)
    line = {"product_id": str(book.id), "qty": "1"}
    receive(line, attempt_key=KEY)
    receive(line, attempt_key=f"{KEY}-other")
    receive(line)
    book.refresh_from_db()
    assert book.stock == 3


def test_the_reception_key_with_other_content_is_refused_and_brings_nothing_in():
    book = product("Book", stock=6)
    receive({"product_id": str(book.id), "qty": "10"}, attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        receive({"product_id": str(book.id), "qty": "12"}, attempt_key=KEY)
    assert refused.value.code == "inventory.attempt_key_reused"
    assert refused.value.message == (
        "These goods were already received, as they were before your latest changes: they are in Movements. Recording "
        "again brings in more."
    )
    book.refresh_from_db()
    assert book.stock == 16


def test_stock_written_off_again_by_the_same_attempt_is_written_off_once():
    book = product("Book", stock=5, track_stock=True)
    first, again = sent_twice("inventory.stock.write_off", lambda **key: write_off(book, **key), KEY)
    assert (first.stock, again.id, again.stock) == (3, book.id, 3)
    assert StockMovement.objects.count() == 1
    assert recorded("inventory.stock.changed") == 1


def test_the_last_units_written_off_again_are_not_refused_for_lack_of_stock():
    book = product("Book", stock=2, track_stock=True)
    write_off(book, attempt_key=KEY)
    assert write_off(book, attempt_key=KEY).stock == 0


def test_a_write_off_without_a_key_or_with_another_is_another_write_off():
    book = product("Book", stock=9, track_stock=True)
    write_off(book, attempt_key=KEY)
    write_off(book, attempt_key=f"{KEY}-other")
    assert write_off(book).stock == 3


def test_the_write_off_key_with_other_content_is_refused_and_lowers_nothing():
    book = product("Book", stock=5, track_stock=True)
    write_off(book, attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        write_off(book, qty="1", attempt_key=KEY)
    assert refused.value.code == "inventory.attempt_key_reused"
    assert refused.value.message == (
        "This stock was already written off, as it was before your latest changes: it is in Movements. Writing off again "
        "takes more out."
    )
    book.refresh_from_db()
    assert book.stock == 3


def test_a_product_created_again_by_the_same_attempt_is_created_once(general):
    first, again = sent_twice("inventory.product.create", lambda **key: create(initial_stock="6", **key), KEY)
    assert (first.sku, again.id, again.sku, again.stock) == ("10000", first.id, "10000", 6)
    assert Product.objects.count() == 1
    assert StockMovement.objects.count() == 1
    assert recorded("inventory.product.created") == 1


def test_a_product_with_its_own_sku_created_again_is_the_one_made_and_not_a_sku_taken(general):
    first = create(sku="NB-1", attempt_key=KEY)
    assert create(sku="NB-1", attempt_key=KEY).id == first.id


def test_a_product_created_again_is_the_one_made_even_if_its_tax_category_was_turned_off_since(general):
    first = create(attempt_key=KEY)
    type(general).objects.filter(pk=general.pk).update(is_active=False)
    assert create(attempt_key=KEY).id == first.id


def test_a_product_without_a_key_or_with_another_is_another_product(general):
    create(attempt_key=KEY)
    create(attempt_key=f"{KEY}-other")
    create()
    assert Product.objects.count() == 3


def test_the_product_key_with_other_content_is_refused_naming_the_product_made(general):
    create(attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        create(price=350, attempt_key=KEY)
    assert refused.value.code == "inventory.attempt_key_reused"
    assert refused.value.message == (
        "The product Notebook was already created, as it was before your latest changes. Find it in Products: saving "
        "again creates another one."
    )
    assert Product.objects.count() == 1


def test_a_category_created_again_by_the_same_attempt_is_created_once():
    first = create_category(attempt_key=KEY)
    link(product("Rioja"), Category.objects.get(pk=first.id))
    again = create_category(attempt_key=KEY)
    assert (again.id, again.slug, again.product_count) == (first.id, "wines", 1)
    assert Category.objects.count() == 1
    assert recorded("inventory.category.created") == 1


def test_a_category_sent_again_writes_nothing_more():
    first, again = sent_twice("inventory.category.create", create_category, KEY)
    assert (again.id, again.slug) == (first.id, "wines")


def test_a_category_without_a_key_or_with_another_is_another_category():
    create_category(attempt_key=KEY)
    create_category(attempt_key=f"{KEY}-other")
    create_category()
    assert Category.objects.count() == 3


def test_the_category_key_with_other_content_is_refused_naming_the_category_made():
    create_category(attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        create_category(slug="reds", attempt_key=KEY)
    assert refused.value.code == "inventory.attempt_key_reused"
    assert refused.value.message == (
        "The category Wines was already created, as it was before your latest changes. Find it in Categories: saving "
        "again creates another one."
    )
    assert Category.objects.count() == 1


@pytest.mark.parametrize(("make", "kind"), [(create, "product"), (create_category, "category")])
def test_what_the_attempt_made_and_was_deleted_since_is_not_made_again(general, make, kind):
    made = make(attempt_key=KEY)
    run(f"inventory.{kind}.delete", {"id": str(made.id)})
    with pytest.raises(NotFound):
        make(attempt_key=KEY)
