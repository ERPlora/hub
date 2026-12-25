"""What an operation an API key opened asks other apps on the way (``base.operations.call``).

Inside the operation the key opened, a read of another app runs when the key's maker may do that read today, as for the
maker on the screen: selling an article reads it from Inventory. Never a command of another app, never a read its maker
may not do, and nothing changes for a person, who reads with what their role gives them.
"""

import pytest
from live.context import OperationContext, Scope, system_context
from live.errors import PermissionDenied
from live.operations import get as get_operation

from base.api_keys import KeyCaller, key_permissions
from base.operations import call
from base.tenancy.context import use_hub
from base.tenancy.tests import hubs

pytestmark = pytest.mark.django_db(databases=hubs.HUB_DATABASES)

#: What a key that charges holds of its own operation.
CHARGES = frozenset({"sale.take_payment"})
#: What its maker holds: they sell, read the catalog and create articles.
SELLER = frozenset({"sale.take_payment", "inventory.view_product", "inventory.add_product"})
TEA = {"name": "Tea", "sku": "TEA", "price": 150, "tax_category_key": "restaurant.drink"}


@pytest.fixture
def tea(hub_a):
    scope = Scope("host", hub_a.slug)
    with use_hub(hub_a):
        create = get_operation("inventory.product.create")
        create(system_context(scope), create.input.model_validate(TEA))
        yield scope


def a_key(scope: Scope, maker_holds: frozenset[str] = SELLER) -> OperationContext:
    key = KeyCaller(key_id="k1", name="Shop", prefix="erpk_live_ab", permissions=CHARGES, maker_holds=maker_holds)
    return OperationContext(scope=scope, actor=key, permissions=CHARGES)


def test_a_read_its_maker_may_do_runs_on_the_way(tea):
    assert call(a_key(tea), "inventory.product.get", {"product": "TEA"}).sku == "TEA"


def test_a_command_of_another_app_never_runs_on_the_way(tea):
    with pytest.raises(PermissionDenied):
        call(a_key(tea), "inventory.product.create", TEA | {"sku": "TEA2"})


def test_a_read_its_maker_may_not_do_never_runs(tea):
    with pytest.raises(PermissionDenied):
        call(a_key(tea, maker_holds=CHARGES), "inventory.product.get", {"product": "TEA"})


def test_a_person_still_reads_only_what_their_role_gives_them(tea):
    person = OperationContext(scope=tea, actor="saas:1", permissions=CHARGES)
    with pytest.raises(PermissionDenied):
        call(person, "inventory.product.get", {"product": "TEA"})


def test_the_door_never_gives_a_key_what_changes_another_app_even_if_its_maker_may(tea):
    charging = key_permissions(get_operation("sale.checkout.steps"), SELLER)
    key = KeyCaller(key_id="k1", name="Shop", prefix="erpk_live_ab", permissions=charging, maker_holds=SELLER)

    assert ("sale.take_payment" in charging, "inventory.add_product" in charging) == (True, False)
    with pytest.raises(PermissionDenied):
        call(OperationContext(scope=tea, actor=key, permissions=charging), "inventory.product.create", TEA | {"sku": "TEA2"})


@pytest.mark.parametrize("opened", ["printing.job.create", "base.qr_card.print"])
def test_a_key_holds_the_permission_of_what_it_opened_even_if_another_app_changes_with_it(opened):
    assert "printing.print" in key_permissions(get_operation(opened), frozenset({"printing.print"}))
