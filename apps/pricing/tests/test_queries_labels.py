"""What the price lists and the discount rules say in words: their columns on screen and in the file they download."""

import datetime as dt
from decimal import Decimal

from django.utils import translation
from live.operations import get

from apps.pricing.queries.labels import rule_value

from .conftest import HUB_DB, ctx_for, make_group, make_list, make_rule

pytestmark = HUB_DB


def run(name, data=None):
    op = get(name)
    return op(ctx_for(), op.input.model_validate(data or {}))


def test_a_list_says_who_it_is_for_and_when_it_applies():
    gone = make_group("Gone")
    make_list("A", is_default=True)
    make_list("B", customer_group_id=make_group("VIP").id, valid_from=dt.date(2026, 7, 1))
    make_list("C", customer_group_id=gone.id, valid_until=dt.date(2026, 8, 31))
    make_list("D", valid_from=dt.date(2026, 7, 1), valid_until=dt.date(2026, 8, 31))
    gone.delete()
    said = [(row.group_label, row.validity) for row in run("pricing.price_list.list", {"sort": "code"}).rows]
    assert said == [
        ("Everybody", "Always"),
        ("VIP", "From Jul 1, 2026"),
        ("Deleted group", "Until Aug 31, 2026"),
        ("", "Jul 1, 2026 – Aug 31, 2026"),
    ]
    with translation.override("es"):
        rows = run("pricing.price_list.list", {"sort": "code"}).rows
    assert [(row.group_label, row.validity) for row in rows[:3]] == [
        ("Todos", "Siempre"),
        ("VIP", "Desde 1 jul 2026"),
        ("Grupo borrado", "Hasta 31 ago 2026"),
    ]


def test_a_rule_says_what_it_takes_off_and_when_it_applies():
    make_rule("A", percent=Decimal("12.50"))
    make_rule("B", "fixed", amount=50)
    make_rule("C", "buy_x_get_y", buy_quantity=2, get_quantity=1)
    tiers = [{"min_quantity": "3", "percent": "10"}, {"min_quantity": "6.5", "percent": "15"}]
    make_rule("D", "tiered", tiers=tiers, valid_from=dt.date(2026, 7, 1))
    with translation.override("es"):
        rows = run("pricing.rule.list", {"sort": "code"}).rows
    assert [(row.value, row.validity) for row in rows] == [
        ("12,5\xa0%", "Siempre"),
        ("0,50\xa0€ por unidad", "Siempre"),
        ("Compra 2, llévate 1", "Siempre"),
        ("3+: 10\xa0% · 6,5+: 15\xa0%", "Desde 1 jul 2026"),
    ]


def test_an_amount_per_unit_is_in_the_businesss_currency():
    rule = make_rule("B", "fixed", amount=50)
    with translation.override("es"):
        assert rule_value(rule, "PLN") == "0,50\xa0PLN por unidad"
