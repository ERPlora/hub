"""The menus' public page (COMBO-F17): what a visitor without a session reads of it, and nothing of the team's. It
shows the published menus the till offers now, read when it opens; without a published menu it is a page that does
not exist."""

import json

import pytest
from live.context import OperationContext, system_context
from live.errors import NotFound
from live.operations import get

from apps.combo.models import Combo
from base import activation
from base.models.activation import AppActivation
from base.models.business_logo import BusinessLogo
from base.operations import call
from base.tenancy.context import use_hub
from base.tenancy.tests.business import named
from base.tests.test_public_door import B_HOST

from .conftest import HOST, HUB_DB, A, B, make_combo, make_group, make_option, make_product, menu_of_the_day, sandwich_and_beer

pytestmark = HUB_DB

READ = "combo.public.menu"
#: The business's logo, as Settings › Business keeps it (``base.models.business_logo``).
LOGO = "0123456789abcdef.png"


def visitor(scope=A) -> OperationContext:
    """Whoever opens the page: nobody signed in, holding the page's permission and nothing else."""
    return OperationContext(scope=scope, actor=None, permissions=frozenset({"combo.public"}))


def read(scope=A):
    op = get(READ)
    return op(visitor(scope), op.input.model_validate({}))


def published(combo: Combo) -> Combo:
    combo.is_published = True
    combo.save(update_fields=["is_published"])
    return combo


def test_without_a_published_menu_the_page_does_not_exist():
    make_combo("Menu of the day")
    with pytest.raises(NotFound) as caught:
        read()
    assert caught.value.code == "not_found"


def test_it_shows_each_published_menu_with_what_can_be_picked_today():
    combo, groups, products, options = menu_of_the_day()
    published(combo)
    products["lentils"].allergens = ["gluten", "celery"]
    products["lentils"].save(update_fields=["allergens"])
    options["chicken"].is_available = False
    options["chicken"].save(update_fields=["is_available"])
    menus = read().model_dump(mode="json")["menus"]
    assert menus == [
        {
            "id": str(combo.id),
            "name": "Menu of the day",
            "price": 1350,
            "image_url": "",
            "groups": [
                {
                    "id": str(groups["starters"].id),
                    "name": "Starters",
                    "options": [
                        {"id": str(options["lentils"].id), "product_name": "Lentils", "price_delta": 0,
                         "allergens": ["gluten", "celery"]},
                        {"id": str(options["salad"].id), "product_name": "Salad", "price_delta": -50, "allergens": []},
                    ],
                },
                {
                    "id": str(groups["mains"].id),
                    "name": "Mains",
                    "options": [
                        {"id": str(options["hake"].id), "product_name": "Hake", "price_delta": 200, "allergens": []},
                    ],
                },
                {
                    "id": str(groups["drink"].id),
                    "name": "Drink",
                    "options": [
                        {"id": str(options["water"].id), "product_name": "Water", "price_delta": 0, "allergens": []},
                        {"id": str(options["wine"].id), "product_name": "House wine", "price_delta": 0, "allergens": []},
                    ],
                },
            ],
        }
    ]


def test_it_says_whose_page_it_is(client, hub_b):
    named(A, "Restaurante Aurora")
    named(B, "Restaurante Boreal")
    published(menu_of_the_day()[0])
    with use_hub(hub_b):
        published(make_combo("Their menu"))
    page = read().model_dump()
    assert set(page) == {"business_name", "logo_url", "menus"}
    assert (page["business_name"], page["logo_url"]) == ("Restaurante Aurora", "")
    assert door(client, slug=B.key, host=B_HOST).json()["business_name"] == "Restaurante Boreal"
    BusinessLogo.objects.create(name=LOGO)
    shown = read().logo_url
    assert shown.startswith("/p/media/") and shown.endswith(LOGO)


def test_a_menu_not_published_stays_off_the_page():
    published(make_combo("Kids' menu", sort_order=1))
    make_option(make_group(Combo.objects.get(name="Kids' menu"), "Main"), make_product("Nuggets"))
    menu_of_the_day()
    assert [menu.name for menu in read().menus] == ["Kids' menu"]


def test_menus_come_in_the_order_of_the_list_of_menus():
    # The tied menus are created out of alphabetical order, so their ids cannot give the name's tie-break.
    for name, order in (("Zucchini menu", 0), ("Bistro menu", 2), ("Autumn menu", 2)):
        combo = published(make_combo(name, sort_order=order))
        make_option(make_group(combo, "Main"), make_product(f"Dish of {name}"))
    assert [menu.name for menu in read().menus] == ["Zucchini menu", "Autumn menu", "Bistro menu"]


def test_a_published_menu_off_sale_leaves_the_page_without_menus_but_still_there():
    combo = published(menu_of_the_day()[0])
    combo.is_active = False
    combo.save(update_fields=["is_active"])
    assert read().menus == []


def test_a_published_menu_the_till_cannot_complete_is_not_shown():
    published(make_combo("Menu without courses"))
    assert read().menus == []


def test_another_business_s_published_menu_opens_nothing_here(hub_b):
    with use_hub(hub_b):
        combo = published(make_combo("Their menu"))
        make_option(make_group(combo, "Main"), make_product("Their dish"))
        assert [menu.name for menu in read(B).menus] == ["Their menu"]
    with pytest.raises(NotFound):
        read()


# Through the public door, as the page's script calls it


def door(client, data: dict | None = None, *, slug=A.key, host=HOST, **headers):
    return client.post(
        f"/p/{slug}/api/{READ}", json.dumps(data or {}), content_type="application/json", HTTP_HOST=host, **headers
    )


@pytest.mark.usefixtures("spa_manifest")
def test_the_page_is_served_without_a_session(client):
    response = client.get(f"/p/{A.key}/menu", HTTP_HOST=HOST)
    assert response.status_code == 200
    assert response["Content-Type"].startswith("text/html")


def test_the_visitor_reads_the_published_menus_through_the_door(client):
    published(menu_of_the_day()[0])
    page = door(client)
    assert page.status_code == 200, page.content
    assert [menu["name"] for menu in page.json()["menus"]] == ["Menu of the day"]


def test_without_a_published_menu_the_door_answers_a_page_that_does_not_exist_in_the_visitor_s_language(client):
    menu_of_the_day()
    refused = door(client, HTTP_ACCEPT_LANGUAGE="es")
    assert (refused.status_code, refused.json()["error"]["code"]) == (404, "not_found")
    assert refused.json()["error"]["message"] == "Esta página no existe."


def test_the_door_runs_no_other_operation_of_menus(client):
    published(menu_of_the_day()[0])
    other = client.post(f"/p/{A.key}/api/combo.combo.list", "{}", content_type="application/json", HTTP_HOST=HOST)
    assert other.status_code == 404


def turn_off(hub) -> None:
    with use_hub(hub):
        assert AppActivation.objects.filter(host=hub.slug, app="combo").update(state="off", chosen=False) == 1
    activation.forget(hub.slug)


@pytest.mark.usefixtures("spa_manifest")
def test_a_business_that_turned_menus_off_has_no_page(client, hub_a):
    published(menu_of_the_day()[0])
    turn_off(hub_a)
    assert client.get(f"/p/{A.key}/menu", HTTP_HOST=HOST).status_code == 404
    assert door(client).status_code == 404


def test_without_vat_in_the_prices_each_menu_and_supplement_comes_with_its_vat():
    call(system_context(A), "sale.settings.update", {"default_tax_included": False})
    published(menu_of_the_day()[0])
    menu = read().menus[0]
    supplements = {option.product_name: option.price_delta for group in menu.groups for option in group.options}
    # 13,50 € eaten in at 10 %; hake +2,00 € and salad −0,50 € at the menu's rate.
    assert (menu.price, supplements["Hake"], supplements["Salad"]) == (1485, 220, -55)


def test_without_vat_in_the_prices_a_menu_split_among_its_dishes_comes_at_what_its_first_choices_cost():
    call(system_context(A), "sale.settings.update", {"default_tax_included": False})
    published(sandwich_and_beer())
    # 6,00 € shared between the sandwich, 4,15 € at 10 %, and the beer, 1,85 € at 21 %.
    assert read().menus[0].price == 681


def test_with_vat_in_the_prices_a_menu_split_among_its_dishes_comes_at_its_closed_price():
    published(sandwich_and_beer())
    assert read().menus[0].price == 600
