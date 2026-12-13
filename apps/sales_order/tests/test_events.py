"""Sales orders' event vocabulary, ``sales_order.order.<fact in the past tense>``, and what it reacts to."""

from apps.sales_order import events


def declared():
    return {name: value for name, value in vars(events).items() if name.isupper() and isinstance(value, str)}


def test_the_events():
    assert declared() == {
        "ORDER_CREATED": "sales_order.order.created",
        "ORDER_UPDATED": "sales_order.order.updated",
        "ORDER_CANCELLED": "sales_order.order.cancelled",
        "ORDER_DELIVERED": "sales_order.order.delivered",
        # Customers', the cards an order is taken for; it reacts to a merge and an erasure.
        "CUSTOMER_CREATED": "customer.customer.created",
        "CUSTOMER_UPDATED": "customer.customer.updated",
        "CUSTOMER_DELETED": "customer.customer.deleted",
        "CUSTOMER_MERGED": "customer.customer.merged",
        "CUSTOMER_ERASED": "customer.customer.erased",
        "CUSTOMER_RESTORED": "customer.customer.restored",
        # Invoicing's, which change what a customer owes.
        "INVOICE_ISSUED": "invoice.invoice.issued",
        "INVOICE_RECTIFIED": "invoice.invoice.rectified",
        "INVOICE_PAID": "invoice.invoice.paid",
    }


def test_it_reacts_to_a_card_merged_into_another_and_to_one_whose_data_was_erased():
    assert events.REACTIONS == {
        "customer.customer.merged": "sales_order.order.reassign",
        "customer.customer.erased": "sales_order.order.forget_customer",
    }


def test_an_event_it_does_not_react_to_runs_nothing():
    assert events.react(None, "sale.sale.completed", {}) is None
