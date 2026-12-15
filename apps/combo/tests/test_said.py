"""The reads that find what a write of Menus takes by the words a person said, as that write finds it: the menu a new
course or the dishes of a photo go in, a course a change or a removal takes, the course new choices go in or whose
choices are put in order, a choice by its product, and the product of Inventory a new choice offers or a choice takes
instead. One found, several or none, with the refusal the write gives; each asks what every write of Menus asks, to
build menus, never to see them (hub#3364)."""

import pytest
from live.context import Scope
from live.errors import Conflict, InvalidPayload, NotFound, PermissionDenied

from apps.combo.tests.conftest import HUB_DB, ctx_for, make_combo, make_group, make_option, make_product, run
from base.tenancy.context import use_hub

pytestmark = HUB_DB

#: Each read, with what a person says of its record in the menus of ``menus``.
READS = {
    "combo.combo.find": {"combo": "vegano"},
    "combo.group.find": {"combo": "vegano", "group": "postres"},
    "combo.option.course": {"combo": "vegano", "group": "postres"},
    "combo.option.find": {"combo": "vegano", "product": "flan"},
    "combo.option.product": {"product": "natillas"},
    "combo.option.new_product": {"new_product": "natillas"},
}


@pytest.fixture
def menus():
    """«Menú vegano», whose course «Postres caseros» offers «Flan de la casa»; «Menú infantil», whose «Postres
    infantiles» offer «Flan infantil»; and the business's «Natillas caseras»."""
    vegan = make_combo("Menú vegano")
    desserts = make_group(vegan, "Postres caseros")
    flan = make_option(desserts, make_product("Flan de la casa"))
    make_option(make_group(make_combo("Menú infantil"), "Postres infantiles"), make_product("Flan infantil"))
    return {"menu": vegan, "course": desserts, "choice": flan, "product": make_product("Natillas caseras")}


def found(read: str, data: dict, ctx=None) -> dict:
    return run(read, data, ctx).model_dump(mode="json")


def refused(read: str, data: dict) -> str:
    with pytest.raises((Conflict, NotFound, InvalidPayload)) as refusal:
        run(read, data)
    return refusal.value.code


def test_the_menu_is_found_by_its_name_and_by_its_id_before_any_name(menus):
    menu = menus["menu"]
    expected = {"id": str(menu.id), "name": "Menú vegano"}
    assert found("combo.combo.find", {"combo": "vegano"}) == expected
    assert found("combo.combo.find", {"combo_id": str(menu.id), "combo": "infantil"}) == expected


def test_a_course_is_found_inside_its_menu_and_by_its_id_before_any_name(menus):
    course = menus["course"]
    expected = {"id": str(course.id), "name": "Postres caseros", "combo_name": "Menú vegano"}
    assert found("combo.group.find", {"combo": "vegano", "group": "postres"}) == expected
    assert found("combo.group.find", {"id": str(course.id), "combo": "infantil", "group": "infantiles"}) == expected
    assert found("combo.option.course", {"combo": "vegano", "group": "postres"}) == expected
    assert found("combo.option.course", {"group_id": str(course.id), "combo": "infantil", "group": "infantiles"}) == expected


def test_a_choice_is_found_by_its_product_inside_its_menu_and_its_course(menus):
    choice = menus["choice"]
    expected = {
        "id": str(choice.id), "name": "Flan de la casa", "group_name": "Postres caseros", "combo_name": "Menú vegano",
    }
    assert found("combo.option.find", {"combo": "vegano", "product": "flan"}) == expected
    assert found("combo.option.find", {"combo": "vegano", "group": "postres", "product": "flan"}) == expected
    assert found("combo.option.find", {"id": str(choice.id), "combo": "infantil", "product": "infantil"}) == expected


def test_the_product_of_inventory_a_choice_offers_is_found_by_its_name_or_its_id(menus):
    product = menus["product"]
    expected = {"id": str(product.id), "name": "Natillas caseras"}
    assert found("combo.option.product", {"product": "natillas"}) == expected
    assert found("combo.option.product", {"product_id": str(product.id), "product": "flan"}) == expected
    assert found("combo.option.new_product", {"new_product": "natillas"}) == expected
    assert found("combo.option.new_product", {"new_product_id": str(product.id), "new_product": "flan"}) == expected


def test_a_choice_that_keeps_its_product_takes_none_instead(menus):
    """A change of a choice that does not change its product finds no new product, and is not refused."""
    assert found("combo.option.new_product", {}) == {"id": None, "name": ""}


def test_words_several_records_fit_are_refused_as_the_write_refuses_them(menus):
    make_combo("Menú vegano sin gluten")
    make_group(menus["menu"], "Postres de temporada")
    make_option(menus["course"], make_product("Flan de huevo"))
    make_product("Natillas de chocolate")
    assert refused("combo.combo.find", {"combo": "vegano"}) == "combo.combo_ambiguous"
    assert refused("combo.group.find", {"combo": "Menú vegano", "group": "postres"}) == "combo.group_ambiguous"
    assert refused("combo.option.course", {"combo": "Menú vegano", "group": "postres"}) == "combo.group_ambiguous"
    assert refused("combo.option.find", {"combo": "Menú vegano", "product": "flan"}) == "combo.option_ambiguous"
    assert refused("combo.option.product", {"product": "natillas"}) == "inventory.product_ambiguous"
    assert refused("combo.option.new_product", {"new_product": "natillas"}) == "inventory.product_ambiguous"


def test_words_no_record_fits_are_refused_as_the_write_refuses_them(menus):
    assert refused("combo.combo.find", {"combo": "brunch"}) == "not_found"
    assert refused("combo.group.find", {"combo": "vegano", "group": "helados"}) == "not_found"
    assert refused("combo.option.course", {"combo": "vegano", "group": "helados"}) == "not_found"
    assert refused("combo.option.find", {"combo": "vegano", "product": "tarta"}) == "not_found"
    assert refused("combo.option.product", {"product": "tarta"}) == "invalid_field"
    assert refused("combo.option.new_product", {"new_product": "tarta"}) == "invalid_field"


def test_the_words_find_nothing_of_another_business(hub_a, hub_b):
    """Each business in its own database, as production: what A has, B's words never find."""
    with use_hub(hub_a):
        make_option(make_group(make_combo("Menú vegano"), "Postres caseros"), make_product("Flan de la casa"))
        make_product("Natillas caseras")
        in_a = ctx_for(scope=Scope("host", hub_a.slug))
        assert all(run(read, said, in_a).id for read, said in READS.items())  # positive control: A finds them all
    in_b = ctx_for(scope=Scope("host", hub_b.slug))
    with use_hub(hub_b):
        for read, said in READS.items():
            with pytest.raises((NotFound, InvalidPayload)):
                run(read, said, in_b)


@pytest.mark.parametrize("read", sorted(READS))
def test_whoever_builds_menus_reads_it_without_seeing_them(menus, read):
    builder = ctx_for(permissions={"combo.manage"})
    assert found(read, READS[read], builder)["id"]


@pytest.mark.parametrize("read", sorted(READS))
def test_whoever_only_sees_menus_does_not_read_it(menus, read):
    """Every permission of Menus but building them: the read is not theirs, as the writes it checks are not."""
    seer = ctx_for(permissions={"combo.view", "combo.public"})
    with pytest.raises(PermissionDenied):
        run(read, READS[read], seer)
