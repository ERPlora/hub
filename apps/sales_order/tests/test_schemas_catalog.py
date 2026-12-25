"""What the catalog and the usual products of a customer take: the customer, and a page of up to a hundred."""

import uuid

from apps.sales_order.schemas.catalog import CatalogIn, PricesIn, UsualIn

from .test_schemas_orders import invalid_fields

CUSTOMER = uuid.uuid7()


def test_the_catalog_is_read_for_a_customer_a_page_at_a_time():
    asked = CatalogIn(customer_id=CUSTOMER, search=" cerveza ")
    assert (asked.search, asked.category_id, asked.limit, asked.offset) == ("cerveza", None, 50, 0)
    assert invalid_fields(CatalogIn, customer_id=CUSTOMER, limit=101) == {"limit"}
    assert invalid_fields(CatalogIn) == {"customer_id"}


def test_the_usual_products_are_read_for_a_customer():
    assert UsualIn(customer_id=CUSTOMER).customer_id == CUSTOMER
    assert invalid_fields(UsualIn) == {"customer_id"}


def test_the_products_of_an_order_are_priced_for_the_boxes_of_each():
    products = [uuid.uuid7(), uuid.uuid7()]
    assert PricesIn(customer_id=CUSTOMER, product_ids=products, boxes=[12, 1]).boxes == [12, 1]
    assert invalid_fields(PricesIn, customer_id=CUSTOMER, product_ids=products, boxes=[12]) == {"boxes"}
    assert invalid_fields(PricesIn, customer_id=CUSTOMER, product_ids=products, boxes=[12, 0]) == {"boxes.1"}
    assert invalid_fields(PricesIn, customer_id=CUSTOMER, product_ids=products) == {"boxes"}
