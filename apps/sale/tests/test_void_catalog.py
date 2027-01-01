"""What the catalogue the assistant of the browser reads says of the two ways to void an open check (SALE-F18): which one
is for a check with something on it, and that a manager approves it for whoever may not void."""

import pytest

from base.operations_catalog import write_catalog
from base.operations_told import Catalog

TOLD = {
    "sale.order.void": "Void (delete) an open check with nothing on it: it is kept as voided, never erased. One with "
    "something ordered or charged is voided with sale.order.void_ordered.",
    "sale.order.void_ordered": "Void (delete) an open check with something ordered or charged on it: it is kept as "
    "voided, never erased, and what was already charged stays in its sales. Whoever may not void asks for it all the "
    "same: a manager approves it with their PIN on that device.",
}


@pytest.fixture(scope="module")
def told(tmp_path_factory) -> dict:
    folder = tmp_path_factory.mktemp("catalogue") / "operations"
    write_catalog(folder)
    return Catalog(folder).describe("sale", list(TOLD))["operations"]


@pytest.mark.parametrize("name", TOLD)
def test_each_way_to_void_a_check_says_which_checks_it_is_for(told, name):
    # The description keeps the lines its docstring wraps into.
    assert " ".join(told[name].get("description", "").split()) == TOLD[name]
