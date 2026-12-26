"""What a person types to find a table: its number, or the name the screens give it, in the language they read."""

import pytest
from django.utils import translation

from apps.table.models import Table
from apps.table.queries.said_number import finds_table

from .conftest import HUB_DB, make_table

pytestmark = HUB_DB


def found(typed: str) -> list[str]:
    return list(Table.objects.filter(finds_table(typed, "number", "name")).order_by("number").values_list("number", flat=True))


@pytest.mark.parametrize(
    ("language", "typed", "numbers"),
    [
        ("en", "3", ["13", "3"]),
        ("en", "Table 3", ["13", "3"]),
        ("en", "  table   3 ", ["13", "3"]),
        ("es", "MESA 3", ["13", "3"]),
        ("es", "Mesa terr", ["4"]),
        ("en", "Table", ["13", "3", "4"]),
        ("en", "Mesa 3", []),
        ("en", "Tables 3", []),
    ],
)
def test_the_word_the_screens_put_before_the_number_is_not_looked_for(language, typed, numbers):
    make_table("3")
    make_table("13")
    make_table("4", name="Terrace")
    with translation.override(language):
        assert found(typed) == numbers
