"""A new menu sent twice by the same attempt (COMBO-F02): the answer of the first was lost on its way, and the window
sends it again with its key. The retry gets the menu the first made, and the business has one menu with that name."""

import pytest
from live.errors import Conflict

from apps.combo.models import Combo
from apps.tax.models import TaxCategory
from base.tests.sent_twice import sent_twice

from .conftest import FOOD, HUB_DB, events, run

pytestmark = HUB_DB
KEY = "attempt-0190c5a0-0002"


def create(**more):
    return run("combo.combo.create", {"name": "Menu of the day", "price": 1350, "tax_category_key": FOOD, **more})


def test_a_menu_created_again_by_the_same_attempt_is_created_once():
    first, again = sent_twice("combo.combo.create", create, KEY)
    assert (again.id, again.name, again.price) == (first.id, "Menu of the day", 1350)
    assert Combo.objects.count() == 1
    assert len(events("combo.combo.created")) == 1


def test_a_menu_created_again_is_the_one_made_even_if_it_was_changed_since():
    first = create(attempt_key=KEY)
    run("combo.combo.update", {"id": str(first.id), "price": 1400})
    again = create(attempt_key=KEY)
    assert (again.id, again.price) == (first.id, 1400)
    assert Combo.objects.count() == 1


def test_a_menu_created_again_is_the_one_made_even_if_its_tax_category_was_retired_since():
    first = create(attempt_key=KEY)
    TaxCategory.objects.filter(key=FOOD).update(is_active=False)
    assert create(attempt_key=KEY).id == first.id


def test_a_menu_without_a_key_or_with_another_is_another_menu():
    create(attempt_key=KEY)
    create(attempt_key=f"{KEY}-other")
    create()
    assert Combo.objects.count() == 3


def test_the_key_with_other_content_is_refused_naming_the_menu_made():
    create(attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        create(price=1500, attempt_key=KEY)
    assert refused.value.code == "combo.attempt_key_reused"
    assert refused.value.message == (
        "The menu Menu of the day was already created, as it was before your latest changes. Find it in Menus: saving "
        "again creates another one."
    )
    assert Combo.objects.count() == 1
