"""What the assistant is told of deleting a modifier group: the group and its options go, and the products and the
categories that had it stay in the catalog, as the delete window of the Modifiers screen says («Dejará de aplicarse a
1 producto o categoría»).

hub#5123: its description listed the products among what was deleted, and the answer is only the group's id, so the
assistant told the owner that the dishes had gone with the group."""

from live import assistant as shared
from live.operations import get

from apps.inventory.models import Category, Product
from apps.modifier.models import ModifierGroup, ModifierLink, ModifierOption

from .conftest import HUB_DB, group, link, make_category, make_product, option, run

DELETE = "modifier.group.delete"


def test_the_assistant_is_told_that_the_products_of_a_deleted_group_stay():
    assert " ".join(shared.tool_spec(get(DELETE))["description"].split()) == (
        "Delete a modifier group, named by its id or its name, with all its options. It stops applying to its products "
        "and categories, which are not deleted and stay in the catalog; what was already ordered keeps its copy."
    )


@HUB_DB
def test_deleting_a_group_leaves_its_product_and_its_category_as_they_were():
    product, category = make_product(), make_category()
    group("Sauces")
    option(name="Ketchup")
    link("Sauces", product_id=str(product.id))
    link("Sauces", category_id=str(category.id))

    def catalog() -> list[dict]:
        return [Product.objects.values().get(pk=product.id), Category.objects.values().get(pk=category.id)]

    before = catalog()
    run(DELETE, {"group": "Sauces"})

    assert [model.objects.count() for model in (ModifierGroup, ModifierOption, ModifierLink)] == [0, 0, 0]
    assert catalog() == before
