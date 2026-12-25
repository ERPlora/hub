"""The tax categories: ``tax.category.list`` and ``tax.category.get``.

The lists are those of the current product's SQL batteries.
"""

from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone, translation
from live.errors import NotFound

from apps.tax.models import TaxCategory, TaxRule
from apps.tax.queries.categories import no_tax_rule, tax_category_name
from apps.tax.schemas.categories import CategoryGetIn
from base.models import Hub
from base.tenancy.context import use_hub

from .conftest import HUB_DB, A, categories, category, keep_region, rule, run

pytestmark = HUB_DB


# tax.category.list (TAX-F01)


def test_empty_category_list(no_seed):
    assert categories().model_dump() == {
        "rows": [],
        "total": 0,
        "limit": 50,
        "offset": 0,
    }


def test_the_seeded_categories_with_their_rate_in_spain():
    page = categories(language="es")
    rows = {row.key: row for row in page.rows}
    assert [row.key for row in page.rows] == sorted(rows)  # ordered by key
    assert page.total == 11
    food, health = rows["restaurant.food"], rows["service.health"]
    assert (food.display_name, food.name, food.is_system) == (
        "Restauración — comida",
        "Restaurant — food",
        True,
    )
    assert (food.rate_pct, food.operation_class) == (Decimal("10.00"), "subject")
    assert (health.rate_pct, health.operation_class) == (Decimal("0.00"), "exempt")
    assert health.display_description.startswith("Asistencia prestada")


def test_the_rate_column_follows_the_country_and_the_region(no_seed):
    generic, food = category("product.generic"), category("restaurant.food")
    root = rule(generic, "21")
    rule(generic, "5.2", parent=root, tax_type="surcharge")
    rule(generic, "7", region="ES-CN", tax_type="igic")
    rule(food, "10")
    rates = lambda **where: {row.key: row.rate_pct for row in categories(**where).rows}  # noqa: E731
    assert rates() == {
        "product.generic": Decimal("26.20"),
        "restaurant.food": Decimal("10.00"),
    }
    # The Canary Islands never take the national VAT: a category without its IGIC has no rate there.
    assert rates(region_code="ES-CN") == {
        "product.generic": Decimal("7.00"),
        "restaurant.food": None,
    }
    assert rates(country_code="PT") == {
        "product.generic": None,
        "restaurant.food": None,
    }


def test_the_search_finds_the_stored_and_the_translated_texts(no_seed):
    category("restaurant.food", "Restaurant — food", system=True)
    category("service.health", "Service — healthcare (VAT exempt)", system=True)
    keys = lambda language, search: [  # noqa: E731
        r.key for r in categories(language=language, search=search).rows
    ]
    assert keys("es", "COMIDA") == ["restaurant.food"]  # the translated name, any case
    assert keys("es", "food") == ["restaurant.food"]  # the key (and the stored name)
    assert keys("es", "asistencia") == ["service.health"]  # the translated description
    assert keys("es", "healthcare") == ["service.health"]  # the stored name, as the current search
    assert keys("es", "nada") == []


def test_the_column_filters_read_what_the_column_shows(no_seed):
    # The description column shows the translated text; its filter reads that text.
    category("service.health", "Service — healthcare (VAT exempt)", system=True, description="Assistance by medics")
    category("product.books", "Libros", description="Solo papel")
    keys = lambda **where: [r.key for r in categories(language="es", **where).rows]  # noqa: E731
    assert keys(display_description="asistencia prestada") == ["service.health"]
    assert keys(display_description="Assistance") == []  # the stored English is not what is shown
    assert keys(display_description="papel") == ["product.books"]  # an own category, by its own text
    assert keys(display_name="sanitario") == ["service.health"]
    assert keys(name="healthcare") == ["service.health"]
    assert keys(key="books") == ["product.books"]
    assert keys() == ["product.books", "service.health"]  # no filter, no condition


def test_categories_sort_by_any_column_of_the_screen(no_seed):
    category("product.a", "Zeta")
    category("product.b", "Alfa")
    category("product.c", "Media", system=True)
    keys = lambda **order: [r.key for r in categories(**order).rows]  # noqa: E731
    assert keys() == ["product.a", "product.b", "product.c"]
    assert keys(sort="key", dir="desc") == ["product.c", "product.b", "product.a"]
    assert keys(sort="display_name") == ["product.b", "product.c", "product.a"]
    assert keys(sort="is_system", dir="desc")[0] == "product.c"


def test_the_active_categories_to_begin_with_and_the_deactivated_ones_on_asking(no_seed):
    category("product.a")
    TaxCategory.objects.create(key="product.old", name="Old", is_active=False)
    page = categories()
    assert [(r.key, r.is_active) for r in page.rows] == [("product.a", True)]
    assert page.total == 1
    inactive = categories(status="inactive")
    assert ([(r.key, r.is_active) for r in inactive.rows], inactive.total) == ([("product.old", False)], 1)
    assert [(r.key, r.is_active) for r in categories(status="all").rows] == [("product.a", True), ("product.old", False)]


def test_an_own_category_is_found_by_its_own_text(no_seed):
    category("product.books", "Libros y revistas", description="Solo papel")
    category("restaurant.food", "Restaurant — food", system=True)
    assert [r.key for r in categories(language="es", search="revistas").rows] == [
        "product.books"
    ]
    assert [r.key for r in categories(language="es", search="papel").rows] == [
        "product.books"
    ]
    assert [r.key for r in categories(is_system=False).rows] == ["product.books"]
    assert [r.key for r in categories(is_system=True).rows] == ["restaurant.food"]


def test_category_pages_are_stable(no_seed):
    for n in range(5):
        category(f"product.p{n}")
    pages = [categories(limit=2, offset=offset) for offset in (0, 2, 4)]
    assert [row.key for page in pages for row in page.rows] == [
        f"product.p{n}" for n in range(5)
    ]
    assert [(page.total, len(page.rows)) for page in pages] == [(5, 2), (5, 2), (5, 1)]


# tax.category.get


def test_get_a_category_by_its_key():
    food = run(
        "tax.category.get",
        CategoryGetIn(key="restaurant.food"),
        role="hub_employee",
        language="es",
    )
    assert (food.key, food.display_name, food.is_system) == (
        "restaurant.food",
        "Restauración — comida",
        True,
    )


def test_get_a_missing_category(no_seed):
    with pytest.raises(NotFound) as excinfo:
        run("tax.category.get", CategoryGetIn(key="product.books"))
    assert str(excinfo.value.message) == "This tax category does not exist."


def test_the_name_of_a_tax_category_is_the_one_taxes_shows():
    """As Sales and Invoicing name a category when its line is refused for want of a rule."""
    shown = run("tax.category.get", CategoryGetIn(key="service.generic"), language="es").display_name
    with translation.override("es"):
        assert tax_category_name("service.generic") == shown != "service.generic"
    # A key no category has any more (deleted in the Hub admin after the line was added) is all there is to name.
    assert tax_category_name("ghost.category") == "ghost.category"


def test_what_no_rule_applies_to_says_which_category_it_is_and_where_its_rule_is_made():
    assert no_tax_rule("Haircut", "service.generic") == (
        "“Haircut” cannot be added yet: no tax rule applies to its tax category “Service — generic” here. "
        "Create its rule in Taxes › Rules."
    )
    # A caller that says it of many hands over the names it has read.
    assert "“Own”" in no_tax_rule("Haircut", "own", {"own": "Own"}.__getitem__)


def label(key: str, language: str = "es") -> str:
    return run("tax.category.get", CategoryGetIn(key=key), role="hub_employee", language=language).label


@pytest.mark.parametrize(
    ("language", "said"), [("es", "Restauración — comida · 10\xa0%"), ("en", "Restaurant — food · 10%")]
)
def test_a_category_says_the_rate_it_charges_today_in_the_readers_language(language, said):
    """As the Sections screen says it: «Restauración — comida · 10 %»."""
    assert label("restaurant.food", language) == said
    assert label("Restaurant — food", language) == said  # said by its name, the same category


def test_the_rate_a_category_says_carries_its_components_and_decimals(no_seed):
    root = rule(category("product.books", "Libros"), "4")
    rule(root.category, "0.5", parent=root, tax_type="surcharge")
    assert label("product.books") == "Libros · 4,5\xa0%"
    assert label("product.books", "en") == "Libros · 4.5%"


def test_an_exempt_category_says_that_it_charges_nothing():
    assert label("service.health") == "Servicio — sanitario (exento de IVA) · 0\xa0%"


def test_a_category_says_the_rate_of_the_businesss_region(no_seed):
    generic, food = category("product.generic", "Todo"), category("restaurant.food", "Comida")
    rule(generic, "21")
    rule(generic, "7", region="ES-CN", tax_type="igic")
    rule(food, "10")
    keep_region("ES-CN")
    # The national VAT never stands in for a missing IGIC rule.
    assert (label("product.generic"), label("restaurant.food")) == ("Todo · 7\xa0%", "Comida")


def test_a_category_without_a_rule_in_force_says_its_name_alone(no_seed):
    today = timezone.localdate()
    category("product.none", "Sin regla")
    rule(category("product.off", "Desactivada"), "21", is_active=False)
    rule(category("product.past", "Pasada"), "18", valid_to=today - timedelta(days=2))
    rule(category("product.next", "Futura"), "22", valid_from=today + timedelta(days=2))
    keys = ("product.none", "product.off", "product.past", "product.next")
    assert [label(key) for key in keys] == ["Sin regla", "Desactivada", "Pasada", "Futura"]


def test_a_category_says_the_rate_of_the_businesss_country_never_another_one():
    """The factory catalogue brings Spain's rules alone: a business in Portugal charges by its own."""
    Hub.objects.filter(slug=A.key).update(country="PT")
    rule(TaxCategory.objects.get(key="product.generic"), "23", country="PT")
    with use_hub(Hub.objects.get(slug=A.key)):
        assert label("product.generic") == "Producto — general · 23\xa0%"
        assert label("restaurant.food") == "Restauración — comida"


def test_a_line_is_charged_only_at_a_category_that_exists_and_is_active(no_seed):
    # TAX-F21: the one rule every app that sells with a category reads (a product, a service, a section, an option,
    # a menu): a deactivated category is as none, also in a list's filter.
    from apps.tax.queries.categories import chargeable, not_chargeable

    live = category("product.a")
    gone = TaxCategory.objects.create(key="product.gone", name="Gone", is_active=False)
    assert [chargeable(live), chargeable(gone), chargeable(None)] == [True, False, False]
    rule(live)
    rule(gone)
    refused = TaxRule.objects.filter(not_chargeable("category"))
    assert [found.category.key for found in refused] == ["product.gone"]
