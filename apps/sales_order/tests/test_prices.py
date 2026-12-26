"""What a customer pays for each product, without VAT: their group's price list or the catalog's price, as Price lists
resolves it, with the VAT taken out when that price carries it; per box, or per kilo of a product sold by weight."""

from decimal import Decimal

from apps.sales_order.prices import Pricer, weighed

from .conftest import HUB_DB, ctx_for, customer, prices_with_tax, product, run

pytestmark = HUB_DB


def hospitality(tax_included: bool | None = False):
    """The group «Hostelería» and its price list, which prices the beer at 15,96 € the box."""
    group = run("customer.group.create", {"name": "Hostelería"})
    listed = run(
        "pricing.price_list.create",
        {"code": "HOST", "name": "Tarifa Hostelería", "customer_group_id": str(group.id), "tax_included": tax_included},
    )
    return group, listed


def in_group(card, group):
    run("customer.customer.set_groups", {"id": str(card.id), "group_ids": [str(group.id)]})


def test_a_customer_without_a_price_list_pays_the_catalog_without_its_vat():
    prices_with_tax(True)
    beer = product("Cerveza rubia caja 24 × 33 cl", "CER-01", 2033)  # 16,80 € + 21 %
    bar = customer("Bar Los Arcos")

    [priced] = Pricer(ctx_for(), bar.id).priced([beer])

    assert (priced.price, priced.tax_rate, priced.price_list) == (1680, Decimal("21.00"), None)


def test_a_catalog_without_vat_is_taken_as_it_is():
    prices_with_tax(False)
    beer = product("Cerveza rubia caja 24 × 33 cl", "CER-01", 1680)

    [priced] = Pricer(ctx_for(), customer("Bar Los Arcos").id).priced([beer])

    assert (priced.price, priced.tax_rate) == (1680, Decimal("21.00"))


def test_a_customer_of_a_group_pays_its_price_list():
    prices_with_tax(True)
    beer = product("Cerveza rubia caja 24 × 33 cl", "CER-01", 2033)
    group, listed = hospitality(tax_included=False)
    run("pricing.price_item.add", {"price_list_id": str(listed.id), "product": "CER-01", "price": 1596})
    plaza = customer("Bar La Plaza")
    in_group(plaza, group)

    [priced] = Pricer(ctx_for(), plaza.id).priced([beer])

    assert (priced.price, priced.price_list) == (1596, "Tarifa Hostelería")


def test_a_price_list_with_vat_has_it_taken_out():
    prices_with_tax(False)
    beer = product("Cerveza rubia caja 24 × 33 cl", "CER-01", 1680)
    group, listed = hospitality(tax_included=None)
    run("pricing.price_item.add", {"price_list_id": str(listed.id), "product": "CER-01", "price": 1931})
    plaza = customer("Bar La Plaza")
    in_group(plaza, group)
    prices_with_tax(True)

    [priced] = Pricer(ctx_for(), plaza.id).priced([beer])

    assert priced.price == 1596  # 19,31 € with 21 % of VAT


def test_a_price_list_with_the_tax_included_prices_its_customers_without_its_vat():
    # 3,00 € with 21 % of VAT is 2,48 € without it, whether the business sells with VAT or without it.
    folders = product("Carpetas", "CAR-01", 500)
    group, listed = hospitality(tax_included=True)
    for price, start in ((300, "1"), (250, "12")):
        run("pricing.price_item.add", {"price_list_id": str(listed.id), "product": "CAR-01", "price": price, "min_quantity": start})
    office = customer("Gestoría Centro")
    in_group(office, group)

    for business_carries in (True, False):
        prices_with_tax(business_carries)
        pricer = Pricer(ctx_for(), office.id)
        assert [(each.price, each.price_list) for each in pricer.priced([folders])] == [(248, "Tarifa Hostelería")]
        assert [pricer.price(folders, boxes).price for boxes in (2, 12)] == [248, 207]


def test_between_a_price_list_with_vat_and_one_without_it_the_lower_price_without_vat_wins():
    prices_with_tax(True)
    folders = product("Carpetas", "CAR-01", 500)
    with_vat, listed = hospitality(tax_included=True)
    run("pricing.price_item.add", {"price_list_id": str(listed.id), "product": "CAR-01", "price": 300})
    without_vat = run("customer.group.create", {"name": "Autónomos"})
    other = run(
        "pricing.price_list.create",
        {"code": "AUTO", "name": "Tarifa Autónomos", "customer_group_id": str(without_vat.id), "tax_included": False},
    )
    item = run("pricing.price_item.add", {"price_list_id": str(other.id), "product": "CAR-01", "price": 260})
    office = customer("Gestoría Centro")
    run("customer.customer.set_groups", {"id": str(office.id), "group_ids": [str(with_vat.id), str(without_vat.id)]})

    assert (Pricer(ctx_for(), office.id).price(folders).price, Pricer(ctx_for(), office.id).price(folders).price_list) == (
        248,
        "Tarifa Hostelería",
    )
    run("pricing.price_item.update", {"id": str(item.id), "price": 240})
    assert (Pricer(ctx_for(), office.id).price(folders).price, Pricer(ctx_for(), office.id).price(folders).price_list) == (
        240,
        "Tarifa Autónomos",
    )


def test_the_customer_s_price_list_beats_the_catalog_even_when_the_catalog_is_cheaper_without_vat():
    # 3,75 € with VAT is 3,10 € without it, under the 3,50 € of the list: a list's price is never compared with the
    # catalog's, which only prices a product that no list has.
    prices_with_tax(True)
    screws = product("Tornillo", "TOR-01", 375)
    nails = product("Clavo", "CLA-01", 300)
    group, listed = hospitality(tax_included=False)
    run("pricing.price_item.add", {"price_list_id": str(listed.id), "product": "TOR-01", "price": 350})
    with_vat = run(
        "pricing.price_list.create",
        {"code": "IVA", "name": "Con IVA", "customer_group_id": str(group.id), "tax_included": True},
    )
    # 3,63 € with VAT, 3,00 € without it, over the 2,48 € of the catalog's 3,00 € with VAT.
    run("pricing.price_item.add", {"price_list_id": str(with_vat.id), "product": "CLA-01", "price": 363})
    plaza = customer("Bar La Plaza")
    in_group(plaza, group)

    pricer = Pricer(ctx_for(), plaza.id)

    assert [(each.price, each.price_list) for each in pricer.priced([screws, nails])] == [
        (350, "Tarifa Hostelería"),
        (300, "Con IVA"),
    ]


def test_without_a_price_list_with_vat_price_lists_is_asked_once_per_price(monkeypatch):
    # The catalog asks for a price per product: a second question to Price lists, for the lists with VAT, only when the
    # business has one.
    prices_with_tax(True)
    folders = product("Carpetas", "CAR-01", 500)
    group, listed = hospitality(tax_included=False)
    run("pricing.price_item.add", {"price_list_id": str(listed.id), "product": "CAR-01", "price": 300})
    office = customer("Gestoría Centro")
    in_group(office, group)
    asked = []
    real = Pricer.ask
    monkeypatch.setattr(Pricer, "ask", lambda self, *args: asked.append(args[-1]) or real(self, *args))

    pricer = Pricer(ctx_for(), office.id)
    assert [pricer.price(folders).price for _ in range(2)] == [300, 300]
    assert asked == [False, False]
    hospitality_with_vat = run("pricing.price_list.create", {"code": "IVA", "name": "Con IVA", "tax_included": True})
    assert hospitality_with_vat.tax_included is True
    assert Pricer(ctx_for(), office.id).price(folders).price == 300
    assert asked == [False, False, False, True]


def test_a_product_sold_by_weight_is_priced_per_kilo_whatever_its_unit_of_weight():
    prices_with_tax(False)
    loin = product("Lomo de cerdo caja", "LOM-01", 810, unit="kg", box_weight="5")
    ham = product("Jamón loncheado", "JAM-01", 250, unit="g", price_quantity="100", pricing_unit="g")
    beer = product("Cerveza rubia caja 24 × 33 cl", "CER-01", 1680)

    assert [weighed(each) for each in (loin, ham, beer)] == [True, True, False]
    priced = Pricer(ctx_for(), customer("Restaurante La Huerta").id).priced([loin, ham])
    assert [each.price for each in priced] == [810, 2500]


def test_a_volume_price_of_the_price_list_prices_every_box_from_the_boxes_it_starts_at():
    # PRICING-F07: a price for a volume is the product again in the price list, from another quantity.
    prices_with_tax(True)
    paper = product("Caja de folios", "FOL-01", 2450)
    group, listed = hospitality(tax_included=None)
    for price, start in ((2245, "1"), (1990, "10")):
        run("pricing.price_item.add", {"price_list_id": str(listed.id), "product": "FOL-01", "price": price, "min_quantity": start})
    office = customer("Oficinas Centro")
    in_group(office, group)

    pricer = Pricer(ctx_for(), office.id)

    assert [pricer.price(paper, boxes).price for boxes in (1, 9, 10, 12)] == [1855, 1855, 1645, 1645]


def test_a_product_sold_by_weight_reaches_a_volume_price_by_the_kilos_of_its_boxes():
    prices_with_tax(False)
    loin = product("Lomo de cerdo caja", "LOM-01", 810, unit="kg", box_weight="2.5")
    ham = product("Jamón loncheado caja", "JAM-01", 250, unit="g", price_quantity="100", pricing_unit="g", box_weight="2.5")
    group, listed = hospitality()
    for sku, price, start in (("LOM-01", 720, "2.5"), ("JAM-01", 220, "5000")):
        run("pricing.price_item.add", {"price_list_id": str(listed.id), "product": sku, "price": price, "min_quantity": start})
    huerta = customer("Restaurante La Huerta")
    in_group(huerta, group)

    pricer = Pricer(ctx_for(), huerta.id)

    assert [pricer.price(loin, boxes).price for boxes in (1, 2)] == [720, 720]
    assert pricer.price(loin, 1).price_list == "Tarifa Hostelería"
    # A row of the catalog is no line yet: its price is a kilo's, asked once.
    assert [(each.price, each.price_list) for each in pricer.priced([loin, ham])] == [(810, None), (2500, None)]
    assert [pricer.price(ham, boxes).price for boxes in (1, 2)] == [2500, 2200]

def test_a_box_under_a_kilo_keeps_the_price_of_its_price_list():
    prices_with_tax(False)
    cheese = product("Queso fresco caja", "QUE-01", 799, unit="kg", box_weight="0.5")
    group, listed = hospitality()
    run("pricing.price_item.add", {"price_list_id": str(listed.id), "product": "QUE-01", "price": 720})
    huerta = customer("Restaurante La Huerta")
    in_group(huerta, group)

    pricer = Pricer(ctx_for(), huerta.id)

    assert [each.price for each in pricer.priced([cheese])] == [720]
    assert [(pricer.price(cheese, boxes).price, pricer.price(cheese, boxes).price_list) for boxes in (1, 2, 3)] == [
        (720, "Tarifa Hostelería")
    ] * 3

def test_boxes_that_reach_no_other_price_keep_the_price_of_one():
    prices_with_tax(False)
    cheese = product("Queso fresco caja", "QUE-01", 799, unit="kg", box_weight="0.5")
    screws = product("Tornillo", "TOR-01", 225, unit="ud", price_quantity="100", pricing_unit="ud")

    pricer = Pricer(ctx_for(), customer("Restaurante La Huerta").id)

    assert [pricer.price(cheese, boxes).price for boxes in (1, 3)] == [799, 799]
    # A price for a hundred stays that of the hundred, never one screw's rounded to the cent (2 cents).
    assert [(pricer.price(screws, boxes).price, pricer.price(screws, boxes).per) for boxes in (1, 2)] == [
        (225, Decimal(100))
    ] * 2

def test_a_price_for_a_hundred_units_is_the_hundred_s_without_its_vat_for_any_boxes():
    # The price as it is set (3,00 € the hundred with VAT): the line multiplies it once, as the till does.
    prices_with_tax(True)
    screws = product("Tornillo", "TOR-01", 350, unit="ud", price_quantity="100", pricing_unit="ud")
    group, listed = hospitality(tax_included=None)
    for price, start in ((300, "1"), (250, "1000")):
        run("pricing.price_item.add", {"price_list_id": str(listed.id), "product": "TOR-01", "price": price, "min_quantity": start})
    plaza = customer("Bar La Plaza")
    in_group(plaza, group)

    pricer = Pricer(ctx_for(), plaza.id)

    assert [(each.price, each.per) for each in pricer.priced([screws])] == [(248, Decimal(100))]
    assert [(pricer.price(screws, boxes).price, pricer.price(screws, boxes).per) for boxes in (1, 100, 1000)] == [
        (248, Decimal(100)),
        (248, Decimal(100)),
        (207, Decimal(100)),
    ]
    beer = product("Cerveza rubia caja 24 × 33 cl", "CER-01", 2033)
    loin = product("Lomo de cerdo caja", "LOM-01", 810, unit="kg", box_weight="5")
    assert [each.per for each in pricer.priced([beer, loin])] == [Decimal(1), Decimal(1)]


def test_a_product_whose_vat_cannot_be_resolved_is_left_out():
    prices_with_tax(False)
    beer = product("Cerveza rubia caja 24 × 33 cl", "CER-01", 1680)
    run("tax.category.create", {"key": "shop.own", "name": "Propia"})
    loose = product("Sin tipo", "SIN-01", 100, tax="shop.own")

    priced = Pricer(ctx_for(), customer("Bar Los Arcos").id).priced([loose, beer])

    assert [each.product_id for each in priced] == [beer.id]


def test_a_product_of_a_deactivated_own_category_is_left_out_until_it_is_brought_back():
    # TAX-F21: a sales order does not sell what the till does not, so a deactivated category leaves its product out.
    prices_with_tax(False)
    run("tax.category.create", {"key": "shop.flowers", "name": "Flores"})
    run("tax.rule.create", {"country_code": "ES", "tax_category_key": "shop.flowers", "rate_pct": "10"})
    roses = product("Rosas", "ROS-01", 900, tax="shop.flowers")
    bar = customer("Bar Los Arcos")
    run("tax.category.deactivate", {"tax_category_key": "shop.flowers"})
    today = run("inventory.product.get", {"id": str(roses.id)})
    assert Pricer(ctx_for(), bar.id).priced([today]) == []
    run("tax.category.activate", {"tax_category_key": "shop.flowers"})
    again = run("inventory.product.get", {"id": str(roses.id)})
    assert [(each.product_id, each.tax_category_key) for each in Pricer(ctx_for(), bar.id).priced([again])] == [
        (roses.id, "shop.flowers")
    ]


def juice_offer(rule: dict):
    """A juice at 3,50 € with its 10 % of VAT, and a discount rule of Price lists for it."""
    prices_with_tax(True)
    juice = product("Zumo de naranja", "ZUM-01", 350, tax="product.reduced")
    run("pricing.rule.create", {"applies_to": "product", "product": "ZUM-01", **rule})
    return juice


def test_a_discount_rule_of_price_lists_takes_its_part_of_the_line_as_its_discount():
    # PRICING-F13: two of every three juices paid, one free; the price of a box stays the one before the discount.
    juice = juice_offer({"code": "3X2", "name": "Compra 2, llévate 1", "rule_type": "buy_x_get_y", "buy_quantity": 2, "get_quantity": 1})

    pricer = Pricer(ctx_for(), customer("Bar Los Arcos").id)

    assert [(each.price, each.discount, each.rule) for each in (pricer.price(juice, boxes) for boxes in (2, 6, 7))] == [
        (318, Decimal(0), None),
        (318, Decimal("33.33"), "Compra 2, llévate 1"),
        (318, Decimal("28.57"), "Compra 2, llévate 1"),
    ]


def test_a_rule_from_a_quantity_gives_its_discount_once_the_boxes_reach_it():
    juice = juice_offer({"code": "VOL", "name": "10 % desde 5", "rule_type": "percent", "percent": "10", "min_quantity": "5"})

    pricer = Pricer(ctx_for(), customer("Bar Los Arcos").id)

    assert [(pricer.price(juice, boxes).discount, pricer.price(juice, boxes).rule) for boxes in (4, 5)] == [
        (Decimal(0), None),
        (Decimal("10.00"), "10 % desde 5"),
    ]
    # A row of the catalog is priced for one box: no discount from 5 on.
    assert [(each.discount, each.rule) for each in pricer.priced([juice])] == [(Decimal(0), None)]


def discounts(pricer, sold, *boxes) -> list[Decimal]:
    return [pricer.price(sold, each).discount for each in boxes]


def test_a_rule_written_as_a_percent_gives_the_line_that_percent_whatever_its_amount_rounds_to():
    # Off 87,10 €, 5 % is 4,355 €, rounded to 4,36 €, which would be 5,01 %; off 0,30 € it is 2 cents, 6,67 %.
    prices_with_tax(True)
    cola = product("Refresco de cola caja 24 × 33 cl", "REF-01", 1742)
    straw = product("Pajita", "PAJ-01", 30)
    tiers = [{"min_quantity": "5", "percent": "5"}, {"min_quantity": "10", "percent": "7.5"}]
    for code, sold in (("COLA", "REF-01"), ("PAJ", "PAJ-01")):
        rule = {"code": code, "name": "Por volumen", "rule_type": "tiered", "tiers": tiers}
        run("pricing.rule.create", {"applies_to": "product", "product": sold, **rule})

    pricer = Pricer(ctx_for(), customer("Bar Los Arcos").id)

    assert discounts(pricer, cola, 4, 5, 9, 10) == [Decimal(0), Decimal(5), Decimal(5), Decimal("7.5")]
    assert discounts(pricer, straw, 5, 11) == [Decimal(5), Decimal("7.5")]


def test_a_customer_with_a_price_list_and_one_without_it_get_the_same_percent_of_a_rule():
    prices_with_tax(True)
    cola = product("Refresco de cola caja 24 × 33 cl", "REF-01", 1742)
    group, listed = hospitality()
    run("pricing.price_item.add", {"price_list_id": str(listed.id), "product": "REF-01", "price": 1368})
    listed_bar, plain_bar = customer("Bar La Plaza"), customer("Bar Los Arcos")
    in_group(listed_bar, group)
    run("pricing.rule.create", {"code": "VOL", "name": "Cola por volumen", "rule_type": "percent", "percent": "5", "min_quantity": "5"})

    priced = [Pricer(ctx_for(), bar.id).price(cola, 5) for bar in (listed_bar, plain_bar)]

    assert [(each.price, each.discount, each.rule) for each in priced] == [
        (1368, Decimal(5), "Cola por volumen"),
        (1440, Decimal(5), "Cola por volumen"),
    ]


def test_an_amount_per_unit_is_still_the_part_of_the_line_it_takes_off():
    juice = juice_offer({"code": "FIX", "name": "0,50 € menos", "rule_type": "fixed", "amount": 50})

    assert discounts(Pricer(ctx_for(), customer("Bar Los Arcos").id), juice, 1, 5) == [Decimal("14.29")] * 2


def test_a_box_priced_in_another_unit_keeps_the_price_of_one_box_for_more_of_them():
    # 1,00 € the 750 ml is 1,33 € a box of a litre; two boxes stay at 1,33 €, never half of the 2,67 € of two.
    prices_with_tax(False)
    oil = product("Aceite garrafa 1 l", "ACE-01", 100, unit="l", pricing_unit="ml", price_quantity="750")

    pricer = Pricer(ctx_for(), customer("Restaurante La Huerta").id)

    assert [(pricer.price(oil, boxes).price, pricer.price(oil, boxes).per) for boxes in (1, 2)] == [(133, Decimal(1))] * 2


def test_a_rule_from_a_quantity_counts_the_kilos_of_every_box_of_a_product_sold_by_weight():
    prices_with_tax(False)
    loin = product("Lomo de cerdo caja", "LOM-01", 810, unit="kg", box_weight="5")
    rule = {"code": "VOL", "name": "10 % desde 8 kg", "rule_type": "percent", "percent": "10", "min_quantity": "8"}
    run("pricing.rule.create", {"applies_to": "product", "product": "LOM-01", **rule})

    pricer = Pricer(ctx_for(), customer("Restaurante La Huerta").id)

    # One box is 5 kg and reaches no rule; two are 10 kg, at the price of a kilo with the rule's 10 %.
    assert [(each.price, each.discount, each.rule) for each in (pricer.price(loin, boxes) for boxes in (1, 2))] == [
        (810, Decimal(0), None),
        (810, Decimal("10.00"), "10 % desde 8 kg"),
    ]
