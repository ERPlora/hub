"""Adding a product to an open check through the assistant draws no card for words that fit no product of the catalog.

Asked for «two cafés con leche» at a bar whose menu calls it «White coffee», or for «gambas a la plancha» when the menu
says «Gambas QA a la plancha», the card showed the words as they were said, and the person's yes failed with «A product
of the ticket is no longer in the catalog. Remove the line and add it again.», with no line to remove (hub#2269). The
write checks the product before its card, as Menus and Inventory do: words that fit none, or several, draw no card and
the model hears them, to look the product up or ask (SALE-F20, BASE-F97). Should the refusal still come after the yes
(the catalog changed meanwhile, or through the API), it says there is no product with those words.
"""

import pytest
from django.utils import translation
from live.errors import Conflict, InvalidPayload
from live.operations import get, registry

from apps.sale.models.orders import OrderLine
from apps.sale.tests.conftest import HUB_DB, ctx_for, run
from base import cards

pytestmark = HUB_DB

ADD = "sale.order.add_line"
CHECK = "sale.order_line.check"


@pytest.fixture
def menu(product):
    product("White coffee", "WHC", 180, "restaurant.drink")
    product("Gambas QA a la plancha", "GAM-01", 2400, "restaurant.food")
    return product("Espresso", "ESP", 130, "restaurant.drink")


@pytest.fixture
def table_4(menu):
    return str(run("sale.order.open", {"label": "Mesa 4"}).id)


def test_the_add_line_is_checked_before_its_card():
    assert cards.check_of(get(ADD)) == CHECK


def test_the_check_is_no_tool_of_the_assistant_nor_a_route():
    op = registry[CHECK]
    assert (op.kind, op.expose_api) == ("query", False)


# ── The write's own refusal, after the yes or through the API ───────────────────────────────────────────────────────


@pytest.mark.parametrize(
    ("language", "said"),
    [
        ("en", "There is no product “café con leche”. Say which one."),
        ("es", "No hay ningún producto «café con leche». Di cuál."),
    ],
)
def test_the_write_says_there_is_no_product_with_those_words(table_4, language, said):
    with translation.override(language), pytest.raises(InvalidPayload) as refused:
        run(ADD, {"order_id": table_4, "product": "café con leche"})
    assert (refused.value.code, refused.value.fields) == ("invalid_field", {"product": said})
    assert not OrderLine.objects.filter(order_id=table_4).exists()


def test_a_product_named_by_an_id_no_longer_in_the_catalog_is_no_longer_available(table_4, menu):
    """The till's line names its product by the id it read; deleted since, it is no longer in the catalog."""
    run("inventory.product.delete", {"id": str(menu.id)}, ctx_for())
    with pytest.raises(Conflict) as refused:
        run(ADD, {"order_id": table_4, "product_id": str(menu.id)})
    assert refused.value.code == "sale.product_not_available"
