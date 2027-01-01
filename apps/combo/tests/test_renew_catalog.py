"""What the catalogue the assistant of the browser reads says of changing the dishes of a menu with a photo (COMBO-F20):
asking for the operations that change one choice at a time also tells what this one does at once."""

import pytest

from base.operations_catalog import write_catalog
from base.operations_told import Catalog

RENEW_FOR = (
    "Changes the dishes of a menu to those of today's menu (a blackboard, a sheet) in one write, course by course, "
    "instead of one write per choice."
)
RENEW_TOLD = (
    f"{RENEW_FOR} In the courses given, the choices always on the menu stay, the others go and the products given come "
    "in, last and in the order given. Courses not given do not change, and the closed price changes only when a new "
    "one is sent. A dish Inventory lacks is created there, sold inside the menu. One whose name is like that of a "
    "product on sale, or every one when the caller may not add products or the menu has no tax category, refuses the "
    "whole change (combo.dishes_not_found), naming the product most like each, and it can be sent again with that name."
)


@pytest.fixture(scope="module")
def catalog(tmp_path_factory) -> Catalog:
    folder = tmp_path_factory.mktemp("catalogue") / "operations"
    write_catalog(folder)
    return Catalog(folder)


def test_asking_for_the_choices_of_a_menu_also_tells_what_changing_its_dishes_with_a_photo_does(catalog):
    told = catalog.describe("combo", ["combo.list", "combo.get", "option.create", "option.delete"])
    assert "combo.combo.renew" not in told["operations"]
    assert f"combo.combo.renew! — {RENEW_FOR}" in told["choose_from"]


def test_its_contract_says_what_stays_what_goes_and_what_is_created(catalog):
    told = catalog.describe("combo", ["combo.combo.renew"])["operations"]["combo.combo.renew"]
    # The description keeps the lines its docstring wraps into.
    assert " ".join(told["description"].split()) == RENEW_TOLD
