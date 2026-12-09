"""A table's check is shown, paid and charged from its page whatever the till put in it (REDSYS-F03, REDSYS-F05): a set
menu, a supplement on a dish or on a dish of a menu, a line at an open price, a service or a service a voucher pays. The
page's visitor holds no permission of a person of the business: each kind is valued and charged as plain dishes are."""

import pytest

from apps.combo.tests.conftest import make_combo, make_group, make_option
from apps.redsys.models import Payment
from apps.redsys.tests.conftest import deployment, notice_of, notify, settings_saved
from apps.sale.models.sales import Sale
from apps.service.tests.conftest import make_customer
from base.tests.test_public_door import door

from .conftest import HUB_DB, employee, make_product_named, make_table, regenerate, run, visitor

__all__ = ["deployment"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "deployment")]


@pytest.fixture(autouse=True)
def paying():
    settings_saved(table_payments=True)


def menu(check_id, combo, *choices: dict) -> None:
    data = {"order_id": str(check_id), "combo_id": str(combo.id), "choices": list(choices)}
    run("sale.order.add_combo_line", data, employee())


def menu_of_the_day(check_id) -> None:
    """«Menu of the day», 13,50 €, with lentils and hake (+2 €)."""
    combo = make_combo("Menu of the day", price=1350)
    starters = make_group(combo, "Starters", min_choices=1, max_choices=1)
    mains = make_group(combo, "Mains", min_choices=1, max_choices=1)
    lentils = make_option(starters, make_product_named("Lentils", 700))
    hake = make_option(mains, make_product_named("Hake", 1400), price_delta=200)
    menu(check_id, combo, {"option_id": str(lentils.id)}, {"option_id": str(hake.id)})


def burger_and_cheese() -> tuple:
    """A burger, 9,00 €, that offers cheese (+1,00 €) among its extras; and the cheese's id."""
    burger = make_product_named("Burger", 900)
    run("modifier.group.create", {"name": "Extras", "max_choices": 2})
    cheese = run("modifier.option.create", {"group": "Extras", "name": "Cheese", "price_delta": 100})
    run("modifier.link.attach", {"group": "Extras", "product_id": str(burger.id)})
    return burger, str(cheese.id)


def burger_with_cheese(check_id) -> None:
    burger, cheese = burger_and_cheese()
    data = {"order_id": str(check_id), "product_id": str(burger.id), "option_ids": [cheese]}
    run("sale.order.add_line", data, employee())


def burger_menu_with_cheese(check_id) -> None:
    """«Burger menu», 12,00 €, with cheese on its burger."""
    combo = make_combo("Burger menu", price=1200)
    burger, cheese = burger_and_cheese()
    main = make_option(make_group(combo, "Mains", min_choices=1, max_choices=1), burger)
    menu(check_id, combo, {"option_id": str(main.id), "option_ids": [cheese]})


def glass_of_wine(check_id) -> None:
    line = {"name": "Wine by the glass", "unit_price": 350, "tax_category_key": "restaurant.drink"}
    run("sale.order.add_open_line", {"order_id": str(check_id), **line})


def haircut(check_id):
    """A haircut, 25,00 €, on the check; the check as it is after it."""
    service = run("service.service.create", {"name": "Haircut", "price": 2500, "tax_category_key": "service.generic"})
    return run("sale.order.add_service_line", {"order_id": str(check_id), "service_id": str(service.id)}, employee())


def haircut_on_a_voucher(check_id) -> None:
    """A haircut Lucía pays with a session of her voucher, and a glass of wine to pay."""
    check = haircut(check_id)
    package = {"name": "Five cuts", "max_uses": 5, "validity_days": None, "items": [{"service_id": str(check.lines[-1].service_id)}]}
    lucia = make_customer("Lucía Pérez")
    sold = {"package_id": str(run("service.package.create", package).id), "customer_id": str(lucia.id), "amount": 10000}
    run("customer.order.link", {"order_id": str(check_id), "customer_id": str(lucia.id)})
    spent = {"order_id": str(check_id), "line_id": str(check.lines[-1].id), "grant_id": str(run("service.grant.create", sold).id)}
    run("sale.order.apply_voucher", spent)
    glass_of_wine(check_id)


#: What is rung up at the table, and the lines the page shows of it: their names and their amounts.
LINES = {
    "set menu": (menu_of_the_day, [("Menu of the day", 1550)]),
    "supplement": (burger_with_cheese, [("Burger", 1000)]),
    "supplement on a dish of a set menu": (burger_menu_with_cheese, [("Burger menu", 1300)]),
    "open price": (glass_of_wine, [("Wine by the glass", 350)]),
    "service": (haircut, [("Haircut", 2500)]),
    "voucher": (haircut_on_a_voucher, [("Haircut", 0), ("Wine by the glass", 350)]),
}


@pytest.mark.parametrize("kind", LINES)
def test_the_check_is_shown_paid_and_charged_whatever_the_till_put_in_it(client, kind):
    ring_up, shown = LINES[kind]
    table = make_table("3")
    code = regenerate(table)
    check_id = run("table.session.open", {"table_id": str(table.id)}, employee()).order_id
    ring_up(check_id)
    assert door(client, "online_order.public.check", {"code": code}).status_code == 200
    said = run("online_order.public.check", {"code": code}, visitor())
    assert (said.payable, said.reason, said.order_id) == (True, None, check_id)
    assert [(line.name, line.amount) for line in said.lines if not line.is_child] == shown
    run("online_order.public.pay", {"code": code, "order_id": str(check_id), "version": said.version}, visitor())
    notify(notice_of(Payment.objects.get()))
    assert Payment.objects.get().status == "paid"
    assert Sale.objects.get().total == said.total
