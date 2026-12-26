"""What an order adds up to: each line by its boxes or its kilos at its price with its discount, the VAT once per rate,
and an estimate while a line sold by weight waits for its real kilos."""

from decimal import Decimal

import pytest

from apps.sales_order.totals import (
    Line,
    delivered_quantity,
    invoiced_quantity,
    line_amount,
    line_quantity,
    net_price,
    totals,
)


def beer(**fields) -> Line:
    return Line(**{"boxes": 10, "unit_price": 1596, "tax_rate": Decimal("21"), **fields})


def loin(**fields) -> Line:
    return Line(**{"boxes": 2, "unit_price": 810, "tax_rate": Decimal("10"), "weighed": True, "box_weight": Decimal("5"), **fields})


@pytest.mark.parametrize(
    ("price", "discount", "net"),
    [(1596, Decimal("0"), 1596), (1596, Decimal("5"), 1516), (1595, Decimal("10"), 1436), (999, Decimal("100"), 0)],
)
def test_the_discount_comes_off_the_price_rounded_half_up(price, discount, net):
    assert net_price(price, discount) == net


def test_a_line_counts_its_boxes_or_its_kilos():
    assert line_quantity(beer()) == Decimal("10")
    assert line_quantity(loin()) == Decimal("10")
    assert line_quantity(loin(kilos=Decimal("10.35"))) == Decimal("10.35")
    # Without a weight per box, a box counts as a kilo.
    assert line_quantity(loin(box_weight=None)) == Decimal("2")


def test_a_line_amount_is_its_quantity_by_its_net_price_rounded_half_up():
    assert line_amount(beer()) == 15960
    assert line_amount(beer(discount=Decimal("5"))) == 15160
    assert line_amount(loin(kilos=Decimal("10.35"))) == 8384  # 10,35 kg × 8,10 € = 83,835 €


def test_the_totals_close_the_vat_once_per_rate_highest_first():
    figures = totals([beer(), loin(kilos=Decimal("10.35")), beer(unit_price=1368, boxes=4)])

    assert [(rate.rate, rate.base, rate.tax, rate.estimated) for rate in figures.rates] == [
        (Decimal("21"), 15960 + 5472, 4501, False),
        (Decimal("10"), 8384, 838, False),
    ]
    assert (figures.base, figures.tax, figures.total, figures.estimated, figures.to_weigh) == (
        29816,
        5339,
        35155,
        False,
        0,
    )


def test_an_order_with_a_line_still_to_weigh_is_an_estimate():
    figures = totals([beer(), loin()])

    assert [rate.estimated for rate in figures.rates] == [False, True]
    assert (figures.estimated, figures.to_weigh) == (True, 1)


def test_an_order_without_lines_adds_up_to_nothing():
    figures = totals([])
    assert (figures.rates, figures.base, figures.tax, figures.total, figures.estimated) == ([], 0, 0, 0, False)


def test_what_is_delivered_is_counted_in_the_unit_of_the_product():
    assert delivered_quantity(beer(), "ud") == Decimal("10")
    assert delivered_quantity(loin(kilos=Decimal("10.35")), "kg") == Decimal("10.35")
    assert delivered_quantity(loin(kilos=Decimal("10.35")), "g") == Decimal("10350")
    assert delivered_quantity(loin(kilos=Decimal("1250")), "t") == Decimal("1.25")


def test_a_price_for_more_than_one_box_is_multiplied_once_by_the_share_of_it_the_line_takes():
    screws = Line(boxes=200, unit_price=248, tax_rate=Decimal("21"), price_quantity=Decimal(100))
    clips = Line(boxes=500, unit_price=3, tax_rate=Decimal("21"), price_quantity=Decimal(100))
    assert (line_amount(screws), line_amount(clips)) == (496, 15)
    assert (invoiced_quantity(screws), invoiced_quantity(clips)) == (Decimal("2.000"), Decimal("5.000"))
    # Counted to the thousandth, as an invoice counts it: one egg of a dozen at 12,34 € is 0,083 of it.
    egg = Line(boxes=1, unit_price=1234, tax_rate=Decimal("10"), price_quantity=Decimal(12))
    assert (invoiced_quantity(egg), line_amount(egg)) == (Decimal("0.083"), 102)
    assert invoiced_quantity(loin(kilos=Decimal("10.35"))) == Decimal("10.35")


def test_the_equivalence_surcharge_is_closed_apart_from_the_vat_as_the_invoice_closes_it():
    # 47,40 €: 21 % is 9,954 € and 5,2 % is 2,4648 €, each to the cent; the combined 26,2 % would give 12,42 €.
    shop = Line(boxes=20, unit_price=237, tax_rate=Decimal("21"), surcharge_rate=Decimal("5.2"))
    plain = Line(boxes=1, unit_price=1000, tax_rate=Decimal("21"))
    figures = totals([shop, plain])

    assert [(rate.rate, rate.surcharge_rate, rate.base, rate.tax, rate.surcharge) for rate in figures.rates] == [
        (Decimal("21"), Decimal("5.2"), 4740, 995, 246),
        (Decimal("21"), Decimal("0"), 1000, 210, 0),
    ]
    assert (figures.base, figures.tax, figures.total) == (5740, 995 + 246 + 210, 5740 + 1451)
