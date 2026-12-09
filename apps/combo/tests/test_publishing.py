"""Publishing a menu on the menus' public page or taking it off (COMBO-F16): a switch of the menu builder that saves on
the spot, and one tap on the assistant's card, like putting it on sale. As the website does, publishing and taking off
are two writes, «publish» and «unpublish»."""

import pytest
from live import assistant as shared
from live.errors import NotFound, PermissionDenied
from live.models import OutboxEvent
from live.operations import get

from apps.combo.models import Combo
from base import assistant
from base.models import Membership
from base.tests import test_assistant_asks as asks

from .conftest import HUB_DB, ctx_for, make_combo, run

PUBLISH = "combo.combo.publish"
UNPUBLISH = "combo.combo.unpublish"
#: What an owner asks the assistant for, in each language: none of the tools' asks.
ASKED = [
    (PUBLISH, "publica el menú del día en la web", "es"),
    (PUBLISH, "show the kids' menu to people on the web", "en"),
    (UNPUBLISH, "que el menú del día deje de salir en internet", "es"),
    (UNPUBLISH, "take the kids' menu off the internet", "en"),
]

pytestmark = HUB_DB


def updated() -> list[dict]:
    return [event.payload for event in OutboxEvent.objects.filter(name="combo.combo.updated").order_by("created_at", "id")]


def test_a_new_menu_is_not_published_until_the_business_says_so():
    made = run("combo.combo.create", {"name": "Menu of the day", "price": 1350, "tax_category_key": "restaurant.food"})
    assert made.is_published is False
    assert Combo.objects.get().is_published is False


def test_a_menu_is_published_and_taken_off_and_nothing_else_of_it_changes():
    combo = make_combo("Menu of the day", price=1350, kitchen_name="MENU", sort_order=3)
    on = run(PUBLISH, {"combo": "menu of the day"}, ctx_for(actor="ana"))
    combo.refresh_from_db()
    assert (on.is_published, combo.is_published, combo.updated_by) == (True, True, "ana")
    assert (combo.name, combo.price, combo.kitchen_name, combo.sort_order, combo.is_active) == (
        "Menu of the day", 1350, "MENU", 3, True,
    )
    assert run(UNPUBLISH, {"id": str(combo.id)}).is_published is False
    assert updated() == [{"id": str(combo.id), "name": "Menu of the day"}] * 2


@pytest.mark.parametrize("write", [PUBLISH, UNPUBLISH])
def test_saying_what_it_already_is_changes_nothing(write):
    make_combo("Menu of the day", is_published=write == PUBLISH)
    run(write, {"combo": "Menu of the day"})
    assert updated() == []


@pytest.mark.parametrize("write", [PUBLISH, UNPUBLISH])
def test_only_a_manager_publishes_a_menu_or_takes_it_off(write):
    make_combo("Menu of the day", is_published=write == UNPUBLISH)
    with pytest.raises(PermissionDenied):
        run(write, {"combo": "Menu of the day"}, ctx_for("hub_employee"))
    assert Combo.objects.get().is_published is (write == UNPUBLISH)


@pytest.mark.parametrize("write", [PUBLISH, UNPUBLISH])
def test_a_menu_that_is_not_there_is_not_found(write):
    with pytest.raises(NotFound):
        run(write, {"combo": "brunch"})


def test_the_menus_change_publishes_it_too_when_it_is_sent():
    combo = make_combo("Menu of the day")
    run("combo.combo.update", {"id": str(combo.id), "is_published": True})
    combo.refresh_from_db()
    assert combo.is_published is True


# The assistant's card


@pytest.mark.parametrize(("write", "language", "menu"), [(w, "en", "Menu") for w in (PUBLISH, UNPUBLISH)] + [
    (w, "es", "Menú") for w in (PUBLISH, UNPUBLISH)
])
def test_its_card_is_one_tap_naming_the_menu(write, language, menu):
    """Its verb («Publish», «Unpublish») is the screen's, as every write's (base/tests/test_assistant.py)."""
    combo = make_combo("Menú del día")
    card = assistant.cards.card(get(write), {"id": str(combo.id)}, language, ctx_for())
    assert (card["risk"], card["confirm_word"], card["blocked"]) == ("normal", "", False)
    assert [(field["label"], field["value"]) for field in card["fields"]] == [(menu, "Menú del día")]
    assert shared.confirmed(card, "")


@pytest.mark.parametrize(("write", "phrase", "language"), ASKED, ids=[f"{w}-{lang}" for w, _, lang in ASKED])
def test_the_owners_request_offers_its_write_ahead_of_the_menus_change(catalog_of, write, phrase, language):
    tools = catalog_of(Membership.Role.OWNER, language)
    place = asks.place_of_no_ask(tools, write, phrase, language)
    assert place is not None and place <= asks.TOP, place
    assert "combo.combo.update" not in asks.offered_to(tools, phrase, language)[: place - 1]


#: Taking a menu off the web, and unpublishing it by name: no word of these is the tools' asks.
TAKEN_OFF = [
    ("quita el menú del día de la web", "es"),
    ("quita de la web el menú del día", "es"),
    ("despublica el menú del día", "es"),
    ("take the menu of the day off the web", "en"),
    ("unpublish the menu of the day", "en"),
]


@pytest.mark.parametrize(("phrase", "language"), TAKEN_OFF)
def test_taking_a_menu_off_the_web_offers_unpublishing_it_first(catalog_of, phrase, language):
    """What goes is the menu's place on the web, not the menu: before, «quita el menú del día de la web» offered
    withdrawing the menu first and unpublishing it not at all."""
    tools = catalog_of(Membership.Role.OWNER, language)
    offered = asks.offered_to(tools, phrase, language)
    assert UNPUBLISH in offered, offered
    assert {"combo.combo.delete", PUBLISH}.isdisjoint(offered[: offered.index(UNPUBLISH)]), offered


def test_the_menus_change_sends_the_model_to_publishing_instead_of_offering_it():
    description = get("combo.combo.update").ai_spec().description
    assert PUBLISH in description and UNPUBLISH in description
