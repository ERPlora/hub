"""A write of Sales that takes a section, a quick note, a product, a service, a menu, a payment method, a sale or a
customer by the words a person said shows on its card the one it found, never only those words: «add 3,50 under bak» says «Section:
Bakery». The card reads each of them as the write will find it, and a write that takes one as its own datum checks it
with that same read before any card: words several fit, or none, draw no card and the model asks which one; and the yes
holds only for what the card showed (hub#3364, SALE-F01, SALE-F04, SALE-F09, SALE-F12, SALE-F20, SALE-F29, SALE-F30, SALE-F31,
SALE-F35, SALE-F36, SALE-F38, BASE-F97)."""

import dataclasses

import pytest
from live.context import system_context
from live.operations import get

from apps.sale.models.departments import Department
from apps.sale.tests.conftest import HUB_DB, A, ctx_for, run
from base import assistant
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

pytestmark = HUB_DB

GENERIC = "product.generic"
FOOD = "restaurant.food"


def setup(name: str, data: dict):
    return run(name, data, system_context(A))


@pytest.fixture
def shop(product, customer):
    """Two sections («Bakery», «Bar»), two quick notes («No salt», «No ice»), a coffee, two services («Haircut»,
    «Colour»), two menus («Menu of the day», «Menu for kids») with one starter each, three customers («Luis Gómez»,
    «Ana García», «Ana Pérez»), an open check and a sale charged in cash."""
    for name in ("Luis Gómez", "Ana García", "Ana Pérez"):
        customer(name)
    for name in ("Bakery", "Bar"):
        run("sale.department.create", {"name": name, "tax_category_key": GENERIC})
    for text in ("No salt", "No ice"):
        run("sale.quick_note.create", {"text": text})
    product("White coffee", "WHC", 180, "restaurant.drink")
    product("Lentils", "LEN", 500, FOOD, initial_stock="10")
    for name in ("Haircut", "Colour"):
        setup("service.service.create", {"name": name, "price": 2500, "tax_category_key": "service.generic"})
    for menu in ("Menu of the day", "Menu for kids"):
        setup("combo.combo.create", {"name": menu, "price": 1350, "tax_category_key": FOOD})
        setup("combo.group.create", {"combo": menu, "name": "Starters"})
        setup("combo.option.create", {"combo": menu, "group": "Starters", "product": "LEN"})
    order = str(run("sale.order.open", {"label": "Table 4"}).id)
    sale = run(
        "sale.sale.complete",
        {"idempotency_key": "said-0001", "lines": [{"product": "WHC"}], "payments": [{"method": "cash"}]},
    )
    return {"order": order, "sale": sale.number}


def found_cases(order: str, sale: str) -> list[tuple[str, dict, dict]]:
    """Each write with what a person says of its records, and what its card says of each: the one it finds."""
    menu = {"combo": "of the day", "choices": [{"product": "LEN"}]}
    return [
        ("sale.department.update", {"department": "bak", "name": "Bread"}, {"department": "Bakery"}),
        ("sale.department.delete", {"department": "bak"}, {"department": "Bakery"}),
        ("sale.quick_note.update", {"quick_note": "salt", "text": "No salt at all"}, {"quick_note": "No salt"}),
        ("sale.quick_note.delete", {"quick_note": "salt"}, {"quick_note": "No salt"}),
        ("sale.order.add_line", {"order_id": order, "product": "white"}, {"product": "White coffee"}),
        ("sale.order.add_open_line", {"order_id": order, "department": "bak", "unit_price": 350}, {"department": "Bakery"}),
        ("sale.order.add_service_line", {"order_id": order, "service": "hair"}, {"service": "Haircut"}),
        ("sale.order.add_combo_line", {"order_id": order, **menu}, {"combo": "Menu of the day", "choices": ["Lentils"]}),
        ("sale.sale.print", {"sale": sale}, {"sale": sale}),
        ("sale.sale.void", {"sale": sale, "reason": "Charged twice"}, {"sale": sale}),
        ("sale.sale.refund", {"sale": sale, "reason": "Cold"}, {"sale": sale}),
        ("sale.sale.issue_documents", {"sale": sale}, {"sale": sale}),
        ("sale.sale.complete", {**A_CHARGE, "customer": "Luis"}, {"customer": "Luis Gómez"}),
        ("sale.sale.complete_over_limit", {**A_CHARGE, "customer": "Luis"}, {"customer": "Luis Gómez"}),
    ]


#: A counter sale of a coffee, in cash.
A_CHARGE = {"idempotency_key": "said-0003", "lines": [{"product": "WHC"}], "payments": [{"method": "cash"}]}

#: What a person says of each write's records that several of them fit (two sections and two quick notes with a «b» or
#: an «o», two services with a «u», two menus), and the refusal the model hears instead of a card.
SEVERAL = [
    ("sale.department.update", {"department": "ba", "name": "Bread"}, "sale.department_ambiguous"),
    ("sale.department.delete", {"department": "ba"}, "sale.department_ambiguous"),
    ("sale.quick_note.update", {"quick_note": "no", "text": "None"}, "sale.quick_note_ambiguous"),
    ("sale.quick_note.delete", {"quick_note": "no"}, "sale.quick_note_ambiguous"),
    ("sale.order.add_open_line", {"department": "ba", "unit_price": 350}, "sale.department_ambiguous"),
    ("sale.order.add_service_line", {"service": "u"}, "service.service_ambiguous"),
    ("sale.order.add_combo_line", {"combo": "menu", "choices": [{"product": "LEN"}]}, "combo.combo_ambiguous"),
    ("sale.sale.complete", {**A_CHARGE, "customer": "Ana"}, "customer.customer_ambiguous"),
    ("sale.sale.complete_over_limit", {**A_CHARGE, "customer": "Ana"}, "customer.customer_ambiguous"),
]

#: What a person says of each write's records that none of them fits, and the refusal the model hears.
NONE = [
    ("sale.department.update", {"department": "Garden", "name": "Bread"}, "sale.department_not_found"),
    ("sale.department.delete", {"department": "Garden"}, "sale.department_not_found"),
    ("sale.quick_note.update", {"quick_note": "Gluten", "text": "None"}, "sale.quick_note_not_found"),
    ("sale.quick_note.delete", {"quick_note": "Gluten"}, "sale.quick_note_not_found"),
    ("sale.order.add_open_line", {"department": "Garden", "unit_price": 350}, "invalid_field"),
    ("sale.order.add_service_line", {"service": "Massage"}, "sale.service_not_available"),
    ("sale.order.add_combo_line", {"combo": "Brunch", "choices": [{"product": "LEN"}]}, "not_found"),
    ("sale.sale.print", {"sale": "20991231-0042"}, "sale.sale_not_found"),
    ("sale.sale.void", {"sale": "20991231-0042", "reason": "Charged twice"}, "sale.sale_not_found"),
    ("sale.sale.refund", {"sale": "20991231-0042", "reason": "Cold"}, "sale.sale_not_found"),
    ("sale.sale.issue_documents", {"sale": "20991231-0042"}, "sale.sale_not_found"),
    ("sale.sale.complete", {**A_CHARGE, "customer": "Marta"}, "customer.customer_unavailable"),
    ("sale.sale.complete_over_limit", {**A_CHARGE, "customer": "Marta"}, "customer.customer_unavailable"),
]

#: The writes of a check's lines, which also take the open check.
ON_THE_CHECK = {"sale.order.add_open_line", "sale.order.add_service_line", "sale.order.add_combo_line"}


def card_of(write: str, arguments: dict, language: str) -> dict:
    card = assistant.cards.card(get(write), arguments, language, ctx_for(language=language))
    return {field["name"]: field["value"] for field in card["fields"]}


def asked(write: str, arguments: dict, order: str) -> dict:
    return {"order_id": order, **arguments} if write in ON_THE_CHECK else arguments


def test_what_is_said_by_words_is_shown_as_what_the_write_finds(shop):
    """«bak» is «Bakery», «salt» is «No salt», «hair» is «Haircut»: in Spanish and in English, never the words said."""
    for write, arguments, expected in found_cases(shop["order"], shop["sale"]):
        for language in ("es", "en"):
            said = card_of(write, arguments, language)
            assert {name: said.get(name) for name in expected} == expected, (write, language)


def test_the_lines_of_a_new_check_and_of_a_charge_say_what_each_one_finds(shop):
    """Inside the lines of a check opened, or of a charge, a product, a section, a service, a menu and a payment method
    said by words are named as the charge will find them, each line as the check paints it: «card» is the business's
    «Card»."""
    lines = {
        "lines": [{"product": "white"}],
        "open_lines": [{"department": "bak", "unit_price": 350}],
        "service_lines": [{"service": "hair"}],
        "combo_lines": [{"combo": "of the day", "choices": [{"product": "LEN"}]}],
    }
    opened = card_of("sale.order.open", lines, "en")
    charged = card_of("sale.sale.complete", {**lines, "idempotency_key": "said-0002", "payments": [{"method": "card"}]}, "en")
    painted = {
        "lines": ["White coffee"],
        "open_lines": ["Bakery · €3.50"],
        "service_lines": ["Haircut"],
        "combo_lines": ["Menu of the day · Lentils"],
    }
    for said in (opened, charged):
        assert {name: said[name] for name in painted} == painted
    assert charged["payments"][0]["method"] == "Card"


def test_a_line_whose_words_fit_several_records_says_the_words(shop):
    """«ba» is «Bakery» or «Bar»: the line says the words as said, never one of them by a guess."""
    said = card_of("sale.order.open", {"open_lines": [{"department": "ba", "unit_price": 350}]}, "en")
    assert said["open_lines"] == ["ba · €3.50"]


@pytest.mark.parametrize(("write", "arguments", "code"), SEVERAL, ids=[f"{w}-{c}" for w, _, c in SEVERAL])
def test_words_several_records_fit_draw_no_card_and_the_model_hears_it(shop, write, arguments, code):
    plan = turn_as(ctx_for(language="es"), call(write, asked(write, arguments, shop["order"])))
    no_card_but_the_model_hears(plan, code)


@pytest.mark.parametrize(("write", "arguments", "code"), NONE, ids=[f"{w}-{c}" for w, _, c in NONE])
def test_words_no_record_fits_draw_no_card(shop, write, arguments, code):
    plan = turn_as(ctx_for(language="es"), call(write, asked(write, arguments, shop["order"])))
    no_card_but_the_model_hears(plan, code)


def test_a_charge_that_waits_for_an_approval_names_no_customer_to_whoever_may_not_charge(shop):
    """A charge over the discount limit draws its card for whoever lacks its permission, since a manager approves it:
    the accountant, who may neither charge nor see Customers, hears no customer's name from it, one fitting or several;
    without a customer the card is drawn as before."""
    accountant = ctx_for("hub_accountant", language="es")
    write = "sale.sale.complete_over_limit"
    for said in ("Luis", "Ana"):
        plan = turn_as(accountant, call(write, {**A_CHARGE, "customer": said}))
        assert (plan["confirm"], plan["pending"]) == (None, [])
        assert [(done["outcome"], done["code"]) for done in plan["executed"]] == [("refused", "permission_denied")]
        assert "Gómez" not in str(plan) and "García" not in str(plan)
    assert turn_as(accountant, call(write, A_CHARGE))["confirm"]["operation"] == write


def test_the_dish_of_a_menu_is_said_as_found_inside_the_menu_of_its_line(shop):
    """«LEN» is «Lentils» of the menu each line names, the one the charge will price; the course it is picked in goes as
    the person said it. A dish none of the menu's fits stays as said, never one of another menu."""
    setup("inventory.product.create", {"name": "Lemon tart", "sku": "LMT", "price": 450, "tax_category_key": FOOD})
    setup("combo.group.create", {"combo": "Menu for kids", "name": "Desserts"})
    setup("combo.option.create", {"combo": "Menu for kids", "group": "Desserts", "product": "LMT"})
    setup("combo.option.create", {"combo": "Menu for kids", "group": "Desserts", "product": "LEN"})
    lines = [
        {"combo": "of the day", "choices": [{"product": "LEN"}, {"product": "tart"}]},
        {"combo": "kids", "choices": [{"product": "tart", "group": "dessert"}]},
        {"combo": "kids", "choices": [{"product": "LEN", "group": "starter"}, {"product": "LEN"}]},
    ]
    said = card_of("sale.order.open", {"combo_lines": lines}, "en")
    assert said["combo_lines"] == [
        "Menu of the day · Lentils, tart", "Menu for kids · Lemon tart", "Menu for kids · Lentils, LEN",
    ]
    added = card_of("sale.order.add_combo_line", {"order_id": shop["order"], **lines[1]}, "en")
    assert added["choices"] == ["Lemon tart · dessert"]


def with_of_sales(*permissions: str):
    """A person whose role gives, of Sales, only ``permissions``, and sees the menus of Menus: everything else of the
    Hub an administrator has."""
    everything = ctx_for(language="es")
    kept = {held for held in everything.permissions if not held.startswith("sale.")}
    return dataclasses.replace(everything, permissions=frozenset({*kept, *permissions}))


def test_whoever_may_sell_a_menu_without_seeing_the_sales_gets_its_card_with_its_menu_and_dishes(shop):
    """Adding a menu to a check asks to build a check, and charging one to take the payment: not to see the sales."""
    menu = {"combo": "of the day", "choices": [{"product": "LEN"}]}
    cases = [
        ("sale.order.add_combo_line", {"order_id": shop["order"], **menu}, "choices", ["Lentils"]),
        ("sale.order.open", {"combo_lines": [menu]}, "combo_lines", ["Menu of the day · Lentils"]),
    ]
    for write, arguments, datum, expected in cases:
        seller = with_of_sales(get(write).permission)
        assert not seller.has("sale.view_sale")  # positive control: they do not see the sales
        plan = turn_as(seller, call(write, arguments))
        assert (plan["confirm"] or {}).get("operation") == write, (write, plan["executed"])
        assert {field["name"]: field["value"] for field in plan["confirm"]["fields"]}[datum] == expected, write


def test_whoever_may_do_everything_in_sales_but_build_a_check_gets_no_card_of_a_menu_and_hears_no_dish_named(shop):
    seller = with_of_sales(*(permission for permission in ctx_for().permissions
                             if permission.startswith("sale.") and permission != "sale.add_sale"))
    menu = {"combo": "of the day", "choices": [{"product": "LEN"}]}
    plan = turn_as(seller, call("sale.order.add_combo_line", {"order_id": shop["order"], **menu}))
    refused = [(done["outcome"], done["code"]) for done in plan["executed"]]
    assert (plan["confirm"], refused) == (None, [("refused", "not_available")])
    assert "Lentils" not in str(plan["append"]) and "Menu of the day" not in str(plan["append"])


def test_an_open_price_line_at_a_tax_category_draws_its_card(shop):
    """Positive control of the section's check: none said (the line goes at a tax category), nothing to find."""
    arguments = {"order_id": shop["order"], "tax_category_key": GENERIC, "unit_price": 350}
    plan = turn_as(ctx_for(language="es"), call("sale.order.add_open_line", arguments))
    assert plan["confirm"]["operation"] == "sale.order.add_open_line"


def test_the_yes_deletes_nothing_when_another_section_fits_the_words_better_before_it(shop):
    """«Bak» showed «Bakery»; before the yes somebody makes a section called «Bak» (the same name wins over one that
    holds it): the yes deletes neither, and the card it shows now names the new one."""
    done = yes_to_its_card(
        ctx_for(language="es"),
        "sale.department.delete",
        {"department": "Bak"},
        meanwhile=lambda: run("sale.department.create", {"name": "Bak", "tax_category_key": GENERIC}),
    )
    assert done["executed"] == []
    assert Department.objects.filter(name__in=("Bakery", "Bak"), is_deleted=False).count() == 2
