"""What the catalogue the assistant of the browser reads says of changing the dishes of a menu with a photo (COMBO-F20):
asking for the operations that change one choice at a time also tells what this one does at once."""

import pytest

from base.operations_catalog import write_catalog
from base.operations_told import Catalog

RENEW_FOR = (
    "Change the dishes of a menu to those of a photo of today's menu (a blackboard, a sheet) in one write, instead of "
    "one write per choice."
)
RENEW_TOLD = (
    f"{RENEW_FOR} Give each course written in the photo with its products, not the menu's own picture. In those "
    "courses the choices always on the menu stay, the others the photo leaves out go and its products come in, last "
    "and in its order; a dish Inventory lacks is created there, sold inside the menu. The courses the photo does not "
    "list do not change, and the menu's closed price changes only when the photo shows another. When a dish is "
    "refused as not in Inventory and the refusal names one like it, send this whole change again with that name, the "
    "price too; with none like it, ask what it is called there or offer to create it first."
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
