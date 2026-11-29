"""A check titled after its table («Table 4», «Mesa 4») is kept in the business's language, which the kitchen, the
paper and the search share, and each person reads it in their own, whoever titled it. Any other title is someone's
own words and stays as written."""

import pytest

from apps.sale.models.orders import Order
from apps.sale.table_titles import retold, table_title
from base.models import Hub

from .conftest import HUB_DB, A, ctx_for, run

pytestmark = HUB_DB


def test_a_table_is_titled_in_the_language_asked():
    assert (table_title("4", "en"), table_title("4", "es")) == ("Table 4", "Mesa 4")


@pytest.mark.parametrize(
    ("label", "said_in", "to", "told"),
    [
        ("Table 5", "en", "es", "Mesa 5"),
        ("Mesa 5", "es", "en", "Table 5"),
        ("table 5", "en", "es", "Mesa 5"),
        ("Mesa Terraza 1", "es", "en", "Table Terraza 1"),
        ("Mesa 5", "es", "es", "Mesa 5"),
    ],
)
def test_a_tables_title_is_told_in_the_other_language(label, said_in, to, told):
    assert retold(label, said_in, to) == told


@pytest.mark.parametrize("label", ["Ana — terrace", "", "Table ", "Tables 5", "Mesa 5"])
def test_any_other_title_stays_as_written(label):
    assert retold(label, "en", "es") == label


# ── Through Sales' operations ────────────────────────────────────────────────────────────────────


@pytest.fixture
def spanish_business():
    Hub.objects.filter(slug=A.key).update(language="es")


def stored(order) -> str:
    return Order.objects.get(pk=order.id).label


def english():
    return ctx_for(language="en")


def spanish():
    return ctx_for(language="es")


def test_a_check_an_english_person_titles_after_a_table_is_kept_in_the_businesss_language(spanish_business):
    order = run("sale.order.open", {"label": "Table 5"}, english())
    assert stored(order) == "Mesa 5"
    run("sale.order.set_label", {"order_id": str(order.id), "label": "Table 7"}, english())
    assert stored(order) == "Mesa 7"


def test_each_person_reads_a_tables_check_in_their_language_whoever_titled_it(spanish_business):
    order = run("sale.order.open", {"label": "Table 5"}, english())
    assert (order.label, run("sale.order.get", {"order_id": str(order.id)}, spanish()).label) == ("Table 5", "Mesa 5")
    rows = {ctx.language: run("sale.order.list", {"status": "open"}, ctx).rows for ctx in (english(), spanish())}
    assert ([row.label for row in rows["en"]], [row.label for row in rows["es"]]) == (["Table 5"], ["Mesa 5"])


def test_a_person_finds_a_tables_check_by_its_title_in_their_language(spanish_business):
    run("sale.order.open", {"label": "Mesa 5"}, spanish())
    found = run("sale.order.list", {"status": "open", "search": "table 5"}, english())
    assert [row.label for row in found.rows] == ["Table 5"]


def test_a_title_of_its_own_is_kept_and_read_as_written(spanish_business):
    order = run("sale.order.open", {"label": "Ana — terrace"}, english())
    assert (stored(order), run("sale.order.get", {"order_id": str(order.id)}, spanish()).label) == (
        "Ana — terrace",
        "Ana — terrace",
    )
