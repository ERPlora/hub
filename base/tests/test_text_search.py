"""Text searches ignore case and accents on both sides, and every substring search of the hub goes through them."""

import re
from pathlib import Path

from django.conf import settings
from django.db.models import Q
from django.utils import translation

from base.models.locations import DEFAULT_LOCATION_LABEL, Location
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.text_search import contains_text, named_as, plain_text, shown_text

__all__ = ["in_business_a"]

#: A plain ``__icontains`` lookup in a ``Q``, a ``filter``/``exclude`` keyword or a key built in a string.
PLAIN_ICONTAINS = re.compile(r"__icontains\b")


def found(term, *fields):
    rows = Location.objects.filter(contains_text(term, *fields)).exclude(is_default=True)
    return sorted(rows.values_list("name", flat=True))


@HUB_DB
def test_a_term_without_accents_finds_a_name_with_them():
    Location.objects.create(name="Café con leche")
    Location.objects.create(name="Té verde")
    assert found("cafe", "name") == ["Café con leche"]
    assert found("te verde", "name") == ["Té verde"]


@HUB_DB
def test_a_term_with_accents_finds_a_name_without_them_ignoring_case():
    Location.objects.create(name="CAFE SOLO")
    Location.objects.create(name="Menu del dia")
    assert found("Café", "name") == ["CAFE SOLO"]
    assert found("MENÚ DEL DÍA", "name") == ["Menu del dia"]


@HUB_DB
def test_any_of_the_fields_may_contain_it_even_one_that_is_not_text():
    shop = Location.objects.create(name="Shop")
    Location.objects.create(name="Bar")
    assert found(str(shop.id)[-6:].upper(), "name", "id") == ["Shop"]
    assert found("bar", "name", "id") == ["Bar"]


@HUB_DB
def test_the_wildcards_of_like_are_searched_as_themselves():
    Location.objects.create(name="Bar 50%")
    Location.objects.create(name="Bar 500")
    assert found("50%", "name") == ["Bar 50%"]
    assert found("_", "name") == []


@HUB_DB
def test_a_text_shown_otherwise_is_searched_and_sorted_as_it_is_shown():
    Location.objects.create(name="Bar")
    Location.objects.create(name="Garden")
    shown = shown_text("name", [(Q(name="Bar"), "Zinc counter")])
    rows = Location.objects.exclude(is_default=True).annotate(shown=shown)
    assert sorted(rows.filter(contains_text("counter", "shown")).values_list("name", flat=True)) == ["Bar"]
    assert sorted(rows.filter(contains_text("garden", "shown")).values_list("name", flat=True)) == ["Garden"]
    assert list(rows.order_by("shown").values_list("name", flat=True)) == ["Garden", "Bar"]


@HUB_DB
def test_a_text_shown_otherwise_reads_in_the_language_active_when_it_is_built():
    Location.objects.create(name="Shop")
    with translation.override("es"):
        shown = shown_text("name", [(Q(name="Shop"), DEFAULT_LOCATION_LABEL)])
    rows = Location.objects.filter(name="Shop").annotate(shown=shown)
    assert list(rows.values_list("shown", flat=True)) == ["Principal"]


def test_a_plain_text_is_compared_as_the_database_searches_it():
    """What is searched outside the database ignores case and accents as ``contains_text`` does, and runs of spaces."""
    assert plain_text("  Crustáceos ") == "crustaceos"
    assert plain_text("Se CONFIRMA  una cita") == plain_text("se confirmá una cita") == "se confirma una cita"
    assert plain_text("Ñandú") == "nandu"


NAMES = ("Ana", "Ana María Pérez", "José Luis Gómez", "Luisa Ortiz")


def named(said):
    return named_as(NAMES, said, lambda name: name)


def test_what_a_person_says_names_the_one_called_so_before_those_holding_it():
    """Case and accents aside, the one whose whole name it is wins over the ones holding it; else every one holding it,
    so a caller tells one from several; nothing said names none."""
    assert named(" ANA ") == ["Ana"]
    assert named("jose luis") == ["José Luis Gómez"]
    assert named("luis") == ["José Luis Gómez", "Luisa Ortiz"]
    assert (named("marta"), named("  ")) == ([], [])


def test_no_substring_search_of_the_hub_distinguishes_accents():
    root = Path(settings.BASE_DIR)
    offenders = [
        f"{path.relative_to(root)}:{number}"
        for folder in ("apps", "base")
        for path in sorted((root / folder).rglob("*.py"))
        if not {"tests", "migrations"} & set(path.relative_to(root).parts)
        for number, line in enumerate(path.read_text().splitlines(), start=1)
        if PLAIN_ICONTAINS.search(line)
    ]
    assert offenders == [], "search text with base.text_search.contains_text, not __icontains"
