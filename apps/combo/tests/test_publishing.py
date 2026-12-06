"""Publishing a menu on the menus' public page or taking it off (COMBO-F16): a switch of the menu builder that saves on
the spot, and one tap on the assistant's card, like putting it on sale. The builder reads the page's address with the
menu."""

from dataclasses import replace

import pytest
from django.conf import settings
from django.test import RequestFactory
from live import assistant as shared
from live.errors import NotFound, PermissionDenied
from live.models import OutboxEvent
from live.operations import get

from apps.combo.models import Combo
from base import assistant
from base.models import Membership
from base.tests.test_assistant_asks import TOP, offered_to, place_of_no_ask

from .conftest import HOST, HUB_DB, A, ctx_for, make_combo, run

pytestmark = HUB_DB

SET_PUBLISHED = "combo.combo.set_published"
#: What an owner asks the assistant for, in each language.
PUBLISH = ("publica el menú del día en la web", "es")
TAKE_OFF = ("take the kids' menu off the internet", "en")


def updated() -> list[dict]:
    return [event.payload for event in OutboxEvent.objects.filter(name="combo.combo.updated").order_by("created_at", "id")]


def test_a_new_menu_is_not_published_until_the_business_says_so():
    made = run("combo.combo.create", {"name": "Menu of the day", "price": 1350, "tax_category_key": "restaurant.food"})
    assert made.is_published is False
    assert Combo.objects.get().is_published is False


def test_a_menu_is_published_and_taken_off_and_nothing_else_of_it_changes():
    combo = make_combo("Menu of the day", price=1350, kitchen_name="MENU", sort_order=3)
    on = run(SET_PUBLISHED, {"combo": "menu of the day", "is_published": True}, ctx_for(actor="ana"))
    combo.refresh_from_db()
    assert (on.is_published, combo.is_published, combo.updated_by) == (True, True, "ana")
    assert (combo.name, combo.price, combo.kitchen_name, combo.sort_order, combo.is_active) == (
        "Menu of the day", 1350, "MENU", 3, True,
    )
    assert run(SET_PUBLISHED, {"id": str(combo.id), "is_published": False}).is_published is False
    assert updated() == [{"id": str(combo.id), "name": "Menu of the day"}] * 2


def test_saying_what_it_already_is_changes_nothing():
    make_combo("Menu of the day")
    run(SET_PUBLISHED, {"combo": "Menu of the day", "is_published": False})
    assert updated() == []


def test_only_a_manager_publishes_a_menu():
    make_combo("Menu of the day")
    with pytest.raises(PermissionDenied):
        run(SET_PUBLISHED, {"combo": "Menu of the day", "is_published": True}, ctx_for("hub_employee"))
    assert Combo.objects.get().is_published is False


def test_a_menu_that_is_not_there_is_not_found():
    with pytest.raises(NotFound):
        run(SET_PUBLISHED, {"combo": "brunch", "is_published": True})


def test_the_menus_change_publishes_it_too_when_it_is_sent():
    combo = make_combo("Menu of the day")
    run("combo.combo.update", {"id": str(combo.id), "is_published": True})
    combo.refresh_from_db()
    assert combo.is_published is True


# The page's address, read with the menu


def test_the_menu_says_the_address_of_the_menus_page_on_the_host_it_was_asked_from():
    combo = make_combo("Menu of the day")
    ctx = replace(ctx_for(), request=RequestFactory().get("/", HTTP_HOST=HOST))
    read = run("combo.combo.get", {"id": str(combo.id)}, ctx)
    assert read.page_url == f"http://{HOST}/p/{A.key}/menu"


def test_without_a_request_the_address_is_the_business_s_own():
    combo = make_combo("Menu of the day")
    read = run("combo.combo.get", {"id": str(combo.id)})
    assert read.page_url == f"https://{A.key}.{settings.HUB_BASE_DOMAIN}/p/{A.key}/menu"


# The assistant's card


def card_of(write: str, combo, language: str) -> dict:
    return assistant.cards.card(get(write), {"id": str(combo.id), "is_published": True}, language, ctx_for())


@pytest.mark.parametrize(
    ("language", "menu", "published"), [("en", "Menu", "Published online"), ("es", "Menú", "Publicado en internet")]
)
def test_its_card_is_one_tap_saying_the_menu_and_that_it_goes_online(language, menu, published):
    combo = make_combo("Menú del día")
    card = card_of(SET_PUBLISHED, combo, language)
    assert (card["risk"], card["confirm_word"], card["blocked"]) == ("normal", "", False)
    assert [(field["label"], field["value"]) for field in card["fields"]] == [(menu, "Menú del día"), (published, True)]
    assert shared.confirmed(card, "")


@pytest.mark.parametrize(("phrase", "language"), [PUBLISH, TAKE_OFF], ids=["es", "en"])
def test_the_owners_request_offers_the_switch_ahead_of_the_menus_change(catalog_of, phrase, language):
    tools = catalog_of(Membership.Role.OWNER, language)
    place = place_of_no_ask(tools, SET_PUBLISHED, phrase, language)
    assert place is not None and place <= TOP, place
    assert "combo.combo.update" not in offered_to(tools, phrase, language)[: place - 1]


def test_the_menus_change_sends_the_model_to_the_switch_instead_of_offering_it():
    description = get("combo.combo.update").ai_spec().description
    assert SET_PUBLISHED in description
