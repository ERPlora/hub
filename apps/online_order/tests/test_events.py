"""Online orders' event vocabulary: ``online_order.<entity>.<fact in the past tense>``."""

from apps.online_order import events


def declared():
    return {name: value for name, value in vars(events).items() if name.isupper() and isinstance(value, str)}


def test_the_events():
    assert declared() == {
        "QR_CODE_REGENERATED": "online_order.qr_code.regenerated",
        "ORDER_SENT": "online_order.order.sent",
        "ORDER_ACCEPTED": "online_order.order.accepted",
        "ORDER_REJECTED": "online_order.order.rejected",
        "ORDER_CANCELLED": "online_order.order.cancelled",
        "SETTINGS_UPDATED": "online_order.settings.updated",
        "DELIVERY_ZONE_CREATED": "online_order.delivery_zone.created",
        "DELIVERY_ZONE_UPDATED": "online_order.delivery_zone.updated",
        "DELIVERY_ZONE_DELETED": "online_order.delivery_zone.deleted",
        "CUSTOMER_REASSIGNED": "online_order.customer.reassigned",
        "CUSTOMER_ERASED": "online_order.customer.erased",
        # Customers', the ones this app reacts to.
        "CUSTOMER_MERGED": "customer.customer.merged",
        "CUSTOMER_ERASED_IN": "customer.customer.erased",
    }


def test_it_reacts_to_a_card_merged_into_another_and_to_one_whose_data_was_erased():
    assert events.REACTIONS == {
        "customer.customer.merged": "online_order.customer.reassign",
        "customer.customer.erased": "online_order.customer.erase",
    }
