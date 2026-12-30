"""Where the kitchen sends an item reaches the assistant's model by the word its screens say, «Producto» or «Categoría»,
never by the code «product» or «category»."""

import pytest

from base.tests.screen_read import read_as


@pytest.mark.parametrize("operation", ["kitchen.routing.set", "kitchen.routing.clear"])
def test_a_route_reaches_the_model_by_the_name_of_what_it_sends(operation):
    assert read_as(operation, {"kind": "product"}, "es") == {"kind": "Producto"}
    assert read_as(operation, {"kind": "category"}, "es") == {"kind": "Categoría"}


def test_the_list_of_routes_names_what_each_one_sends():
    rows = {"rows": [{"kind": "product"}, {"kind": "category"}]}
    assert read_as("kitchen.routing.list", rows, "es") == {"rows": [{"kind": "Producto"}, {"kind": "Categoría"}]}
