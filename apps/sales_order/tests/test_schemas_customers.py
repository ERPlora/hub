"""What the list of customers to choose from takes: what is searched and a page of up to a hundred."""

from apps.sales_order.schemas.customers import CustomersIn

from .test_schemas_orders import invalid_fields


def test_the_customers_are_searched_a_page_at_a_time():
    asked = CustomersIn(search=" plaza ")
    assert (asked.search, asked.limit, asked.offset) == ("plaza", 50, 0)
    assert invalid_fields(CustomersIn, limit=101) == {"limit"}
