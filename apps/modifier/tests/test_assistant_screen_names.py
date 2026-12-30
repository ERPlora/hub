"""What a modifier group is linked to reaches the assistant's model by the word its screens say, «Producto» or
«Categoría», never by the code «product» or «category»."""

import pytest

from base.tests.screen_read import read_as


@pytest.mark.parametrize("operation", ["modifier.link.attach", "modifier.link.get"])
def test_a_link_reaches_the_model_by_the_name_of_what_it_links(operation):
    assert read_as(operation, {"target_kind": "product"}, "es") == {"target_kind": "Producto"}
    assert read_as(operation, {"target_kind": "category"}, "es") == {"target_kind": "Categoría"}


def test_the_list_of_links_names_what_each_one_links():
    rows = {"rows": [{"target_kind": "product"}, {"target_kind": "category"}]}
    assert read_as("modifier.link.list", rows, "es") == {"rows": [{"target_kind": "Producto"}, {"target_kind": "Categoría"}]}
