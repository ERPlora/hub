"""A tax category a business creates (TAX-F02), corrects (TAX-F20), and deactivates or brings back (TAX-F21)."""

from decimal import Decimal

from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import get

from apps.tax import events
from apps.tax.models import TaxCategory
from apps.tax.schemas.categories import CategoryIn, CategoryRefIn, CategoryRenameIn
from apps.tax.services.categories import create_category
from base.tenancy.context import use_hub

from .conftest import B, HUB_DB, A, categories, category, outbox, refused, rule, run

# tax.category.create (TAX-F02)


@HUB_DB
def test_create_an_own_category(no_seed):
    assert get("tax.category.create") is create_category
    created = run(
        "tax.category.create",
        CategoryIn(key="product.books", name="Libros", description="Papel"),
    )
    books = TaxCategory.objects.get()
    assert created.model_dump() == {
        "id": books.id,
        "key": "product.books",
        "name": "Libros",
        "description": "Papel",
        "display_name": "Libros",
        "display_description": "Papel",
        "is_system": False,
        "is_active": True,
    }
    assert outbox() == [
        (events.CATEGORY_CREATED, A.key, {"id": str(books.id), "key": "product.books"})
    ]


@HUB_DB
def test_a_category_may_be_marked_as_system(no_seed):
    assert (
        run(
            "tax.category.create", CategoryIn(key="product.x", name="X", is_system=True)
        ).is_system
        is True
    )


@HUB_DB
def test_a_repeated_key_is_refused_on_its_field(no_seed):
    category("product.books")
    error = refused(
        Conflict,
        lambda: run(
            "tax.category.create", CategoryIn(key="product.books", name="Other")
        ),
    )
    assert (error.status, error.code) == (409, "tax.category_exists")
    assert error.fields == {"key": "There is already a tax category with that key."}
    assert TaxCategory.objects.count() == 1 and outbox() == []


# tax.category.rename (TAX-F20)


def update(reference, role="hub_admin", scope=A, **fields):
    return run("tax.category.rename", CategoryRenameIn(tax_category_key=reference, **fields), role=role, scope=scope)


def switch(name, reference, role="hub_admin"):
    return run(name, CategoryRefIn(tax_category_key=reference), role=role)


@HUB_DB
def test_correct_the_name_and_description_of_an_own_category_and_keep_its_key(no_seed):
    books = category("product.books", name="Libors", description="Papel")
    fixed = update("product.books", name=" Libros ", description="Libros de papel")
    books.refresh_from_db()
    assert (books.key, books.name, books.description, books.is_active) == (
        "product.books",
        "Libros",
        "Libros de papel",
        True,
    )
    assert (fixed.key, fixed.display_name, fixed.display_description) == (
        "product.books",
        "Libros",
        "Libros de papel",
    )
    assert outbox() == [
        (events.CATEGORY_RENAMED, A.key, {"id": str(books.id), "key": "product.books"})
    ]


@HUB_DB
def test_only_the_texts_said_change_and_the_category_is_named_as_a_person_names_it(no_seed):
    category("product.books", name="Libors", description="Papel")
    update("Libors", name="Libros")
    update("Libros", description="")
    assert TaxCategory.objects.values_list("key", "name", "description").get() == (
        "product.books",
        "Libros",
        "",
    )


@HUB_DB
def test_the_same_texts_again_change_nothing(no_seed):
    category("product.books", name="Libros", description="Papel")
    assert update("product.books", name="Libros", description="Papel").name == "Libros"
    assert update("product.books").name == "Libros"
    assert outbox() == []


@HUB_DB
def test_a_factory_category_is_neither_changed_nor_deactivated(no_seed):
    food = category("restaurant.food", name="Restaurant — food", system=True)
    attempts = [
        lambda: update("restaurant.food", name="Comida"),
        lambda: switch("tax.category.deactivate", "restaurant.food"),
    ]
    for attempt in attempts:
        error = refused(Conflict, attempt)
        assert (error.status, error.code) == (409, "tax.category_system")
        assert str(error) == "A factory tax category cannot be changed."
    food.refresh_from_db()
    assert (food.name, food.is_active) == ("Restaurant — food", True)
    assert outbox() == []


@HUB_DB
def test_a_missing_category_is_not_found(no_seed):
    for attempt in (
        lambda: update("product.books", name="Libros"),
        lambda: switch("tax.category.deactivate", "product.books"),
        lambda: switch("tax.category.activate", "product.books"),
    ):
        error = refused(NotFound, attempt)
        assert (error.status, str(error)) == (404, "This tax category does not exist.")


# tax.category.deactivate and tax.category.activate (TAX-F21)


def offered():
    return [row.key for row in categories().rows]


@HUB_DB
def test_deactivate_and_bring_back_an_own_category(no_seed):
    books = category("product.books", name="Libros")
    its_rule = rule(books, "4")
    off = switch("tax.category.deactivate", "product.books")
    assert (off.key, off.is_active) == ("product.books", False)
    assert offered() == []  # no longer offered to choose
    on = switch("tax.category.activate", "product.books")
    assert (on.key, on.is_active) == ("product.books", True)
    assert offered() == ["product.books"]
    its_rule.refresh_from_db()
    assert (its_rule.is_active, its_rule.rate_pct) == (True, Decimal("4.00"))
    payload = {"id": str(books.id), "key": "product.books"}
    assert outbox() == [
        (events.CATEGORY_DEACTIVATED, A.key, payload),
        (events.CATEGORY_ACTIVATED, A.key, payload),
    ]


@HUB_DB
def test_a_deactivated_category_is_brought_back_by_its_name(no_seed):
    category("product.books", name="Libros")
    switch("tax.category.deactivate", "Libros")
    assert switch("tax.category.activate", "libros").is_active is True


@HUB_DB
def test_twice_is_refused(no_seed):
    category("product.books")
    error = refused(Conflict, lambda: switch("tax.category.activate", "product.books"))
    assert (error.status, error.code, str(error)) == (
        409,
        "tax.category_already_active",
        "That tax category is already active.",
    )
    switch("tax.category.deactivate", "product.books")
    error = refused(Conflict, lambda: switch("tax.category.deactivate", "product.books"))
    assert (error.status, error.code, str(error)) == (
        409,
        "tax.category_already_inactive",
        "That tax category is already deactivated.",
    )
    assert [name for name, *_ in outbox()] == [events.CATEGORY_DEACTIVATED]


@HUB_DB
def test_an_employee_may_not_change_a_category(no_seed):
    category("product.books", name="Libros")
    for attempt in (
        lambda: update("product.books", role="hub_employee", name="Otros"),
        lambda: switch("tax.category.deactivate", "product.books", role="hub_employee"),
        lambda: switch("tax.category.activate", "product.books", role="hub_employee"),
    ):
        refused(PermissionDenied, attempt)
    assert TaxCategory.objects.values_list("name", "is_active").get() == ("Libros", True)
    assert outbox() == []


@HUB_DB
def test_a_change_in_one_business_leaves_the_other_as_it_is(no_seed, hub_b):
    category("product.books", name="Libros")
    with use_hub(hub_b):
        category("product.books", name="Books of B")
        update("product.books", scope=B, name="Libros de B")
        assert run("tax.category.deactivate", CategoryRefIn(tax_category_key="product.books"), scope=B).is_active is False
        assert TaxCategory.objects.values_list("name", "is_active").get(key="product.books") == ("Libros de B", False)
    assert TaxCategory.objects.values_list("name", "is_active").get() == ("Libros", True)
    assert outbox() == []
