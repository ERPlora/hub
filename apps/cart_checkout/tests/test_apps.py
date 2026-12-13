"""The cart_checkout app declares its module metadata, its menu, its permissions, what each role gets,
its scheduled task, what the assistant sees of each operation and its help window."""

import pytest
from django.apps import apps
from live.meta import Category, LiveAppConfig, Nav, module_configs, permissions_for_role
from live.operations import INTERNAL

from base.assistant.cards import check_of
from base.queries import app_help
from base.tenancy.tests.business import HUB_DB
from base.tests import help_videos

PERMISSIONS = [
    "cart_checkout.view_cart",
    "cart_checkout.manage_cart",
    "cart_checkout.checkout",
]

COMMANDS = {
    "cart_checkout.cart.create",
    "cart_checkout.cart.mark_abandoned",
    "cart_checkout.cart.delete",
    "cart_checkout.cart.clear",
    "cart_checkout.cart.cleanup_expired",
    "cart_checkout.item.add",
    "cart_checkout.item.update",
    "cart_checkout.item.remove",
    "cart_checkout.checkout.initiate",
    "cart_checkout.order.mark_paid",
    "cart_checkout.order.fail",
    "cart_checkout.order.complete",
    "cart_checkout.customer.erase",
}
QUERIES = {
    "cart_checkout.cart.list",
    "cart_checkout.cart.get",
    "cart_checkout.item.list",
    "cart_checkout.item.get",
    "cart_checkout.order.list",
    "cart_checkout.order.get",
}
#: The read that tells the scheduler when the expiry of overdue carts has work: only the platform runs it, no tool and
#: no route.
SYSTEM = {"cart_checkout.cart.next_expiry"}
#: The reads that find a cart or an order by the words a person said, as the writes find them, for the assistant's card
#: and the check before it: no tool and no route, each with the permission of the writes it checks (a cart is checked
#: for changing carts or for starting orders, either of them, inside the read).
SAID = {"cart_checkout.cart.find": None, "cart_checkout.order.find": "cart_checkout.checkout"}
#: The read each write that takes a cart or an order by words checks it with before its card.
CHECKED = {
    "cart_checkout.cart.mark_abandoned": "cart_checkout.cart.find",
    "cart_checkout.cart.delete": "cart_checkout.cart.find",
    "cart_checkout.cart.clear": "cart_checkout.cart.find",
    "cart_checkout.item.add": "cart_checkout.cart.find",
    "cart_checkout.checkout.initiate": "cart_checkout.cart.find",
    "cart_checkout.order.mark_paid": "cart_checkout.order.find",
    "cart_checkout.order.fail": "cart_checkout.order.find",
    "cart_checkout.order.complete": "cart_checkout.order.find",
}
#: Marking paid, failing, deleting and erasing a customer's data: the assistant asks for a reinforced
#: confirmation first.
HIGH_RISK = {
    "cart_checkout.order.mark_paid",
    "cart_checkout.order.fail",
    "cart_checkout.cart.delete",
    "cart_checkout.customer.erase",
}
VIEW = "cart_checkout.view_cart"
MANAGE = "cart_checkout.manage_cart"
CHECKOUT = "cart_checkout.checkout"
PERMISSION_OF = {
    **{name: VIEW for name in QUERIES},
    "cart_checkout.cart.create": MANAGE,
    "cart_checkout.cart.mark_abandoned": MANAGE,
    "cart_checkout.cart.delete": MANAGE,
    "cart_checkout.cart.clear": MANAGE,
    "cart_checkout.cart.cleanup_expired": MANAGE,
    "cart_checkout.item.add": MANAGE,
    "cart_checkout.item.update": MANAGE,
    "cart_checkout.item.remove": MANAGE,
    "cart_checkout.checkout.initiate": CHECKOUT,
    "cart_checkout.order.mark_paid": CHECKOUT,
    "cart_checkout.order.fail": CHECKOUT,
    "cart_checkout.order.complete": CHECKOUT,
    "cart_checkout.customer.erase": MANAGE,
}


def cart_checkout():
    return apps.get_app_config("cart_checkout")


def operations():
    from live.operations import registry

    return {
        name: op for name, op in registry.items() if name.startswith("cart_checkout.")
    }


def test_cart_checkout_is_a_live_app():
    config = cart_checkout()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.cart_checkout"
    assert config.label == "cart_checkout"


def test_it_is_a_free_module_of_the_sales_group_with_a_registered_icon():
    config = cart_checkout()
    assert config.kind == "app"
    assert config in module_configs()
    assert config.category is Category.SALES
    assert config.premium is False
    # The old module's bag (`bag-check-outline` is not in the shell yet: UI-REQUESTS.md).
    assert config.icon == "lucide:shopping-bag"
    assert str(config.verbose_name) == "Cart & Checkout"


def test_it_requires_nothing():
    # Products, SKU and price are free text and the customer an email and a name, as in the old
    # module: no foreign key to inventory or customer (WORKBOOK «Decisión»).
    assert cart_checkout().requires == []


def test_it_is_in_the_store_but_in_no_template():
    # Out of the MVP: a business turns it on from the store; no vertical brings it at sign-up.
    config = cart_checkout()
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)
    assert "not the till" in str(config.description).lower()
    assert config.verticals == []
    assert config.listed is True


def test_permissions_are_the_old_module_ones():
    assert list(cart_checkout().permissions) == PERMISSIONS


def test_roles_are_the_four_customer_roles_with_the_hub_prefix():
    assert set(cart_checkout().role_permissions) == {
        "hub_owner",
        "hub_admin",
        "hub_manager",
        "hub_employee",
    }


def test_what_each_role_gets():
    config = cart_checkout()
    for role in ("hub_owner", "hub_admin", "hub_manager"):
        assert permissions_for_role([config], role) == set(PERMISSIONS), role
    assert permissions_for_role([config], "hub_employee") == {VIEW}


def test_navigation_is_carts_and_orders_with_registered_icons():
    entries = cart_checkout().navigation
    assert all(isinstance(entry, Nav) for entry in entries)
    assert [
        (entry.id, str(entry.label), entry.icon, entry.path) for entry in entries
    ] == [
        ("carts", "Carts", "lucide:shopping-bag", "/cart_checkout/carts"),
        ("orders", "Orders", "ion:receipt-outline", "/cart_checkout/orders"),
    ]


def test_the_overdue_carts_expire_at_a_quarter_of_an_hour_only_once_one_expires():
    # CART_CHECKOUT-F07: the worker runs it on every hub as the system (cron in UTC), on demand.
    assert cart_checkout().scheduled_tasks == [
        {
            "name": "expire_overdue_carts",
            "operation": "cart_checkout.cart.cleanup_expired",
            "cron": "*/15 * * * *",
            "catch_up": "collapse",
            "pending": "cart_checkout.cart.next_expiry",
        }
    ]
    assert cart_checkout().scheduled_tasks[0]["operation"] in operations()


def test_what_tells_the_scheduler_when_it_has_work_is_the_platform_s_only():
    for name in SYSTEM:
        op = operations()[name]
        assert op.kind == "query", name
        assert op.permission == "cart_checkout.system", name
        assert op.permission not in cart_checkout().permissions, name
        assert op.ai_spec() is INTERNAL and op.expose_api is False, name


def test_every_operation_is_a_tool_of_the_assistant():
    # The assistant uses the app by voice and text with the user's own session: every operation
    # says what it does, its risk and what a person types to ask for it (``asks``, hub#1100:
    # cart_checkout is listed in LIVE_ASSISTANT_ASKS_REQUIRED).
    ops = {name: op for name, op in operations().items() if name not in SYSTEM | SAID.keys()}
    assert set(ops) == COMMANDS | QUERIES
    for name, op in ops.items():
        assert op.kind == ("command" if name in COMMANDS else "query"), name
        assert op.permission == PERMISSION_OF[name], name
        own = {"description", "asks", "risk", *(("summary",) if name == "cart_checkout.item.add" else ())}
        assert set(op.ai) == own | ({"check"} if name in CHECKED else set()), name
        assert check_of(op) == CHECKED.get(name), name
        assert op.ai["description"], name
        assert op.ai["risk"] == ("high" if name in HIGH_RISK else "normal"), name
        assert op.expose_api is True, name


def test_what_finds_a_cart_or_an_order_by_words_is_no_tool_and_asks_what_its_writes_ask():
    for name, permission in SAID.items():
        op = operations()[name]
        assert op.kind == "query", name
        assert op.permission == permission, name
        assert op.ai_spec() is INTERNAL and op.expose_api is False, name


def test_the_assistant_hears_it_is_not_the_till():
    # The old module described itself as «mark payments»: the assistant could pick it to charge.
    ops = operations()
    for name in ("cart_checkout.order.mark_paid", "cart_checkout.checkout.initiate"):
        assert "not the till" in ops[name].ai["description"].lower(), name


def test_every_input_field_says_what_it_is():
    # The assistant reads the JSON Schema of each input: a field without a description is a guess.
    for name, op in operations().items():
        for field, info in op.input.model_fields.items():
            assert info.description, f"{name}: {field}"


def test_its_help_window_plays_the_app_s_tour_in_spanish_and_in_english():
    assert cart_checkout().help.videos == {"es": "BsQdeNv70R0", "en": "xjvkg4GVStE"}


#: The short video of each task, with the flows it shows: its Spanish and its English one.
TASK_VIDEOS = [
    (("CART_CHECKOUT-F01", "CART_CHECKOUT-F05", "CART_CHECKOUT-F06"), "kx8RsQwjKB8", "WKCQruONKUI"),
]


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_each_task_of_the_help_window_shows_its_short_videos_in_the_person_s_language(language):
    assert help_videos.shown("cart_checkout", language) == help_videos.by_task(TASK_VIDEOS, language)


@pytest.mark.parametrize("language", ["es", "en"])
def test_its_help_teaches_every_task_done_on_its_tabs_and_only_leaves_out_the_assistant_s_and_the_platform_s(language):
    # Adding lines, emptying a cart, starting an order and erasing a customer's data are done with the assistant, and
    # telling other apps is the platform's: everything else is published in the tab where it is done.
    served, read = app_help.help_of(cart_checkout(), language)
    assert served == language
    assert {flow.id: flow.screens for flow in read.flows}["CART_CHECKOUT-F12"] == ("carts", "orders")
    assert sorted(draft.id for draft in read.unpublished) == [
        "CART_CHECKOUT-F02", "CART_CHECKOUT-F03", "CART_CHECKOUT-F04", "CART_CHECKOUT-F08", "CART_CHECKOUT-F13",
        "CART_CHECKOUT-F14",
    ]
