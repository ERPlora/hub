"""Live queries of the service app and the events that re-run them after the COMMIT.

The checks (void_check, adjust_check, redeem_check) are asked at the moment of acting: not followed.
Other apps' events re-run what shows their data: a professional's name and whether they may book
(Staff), a customer's name and whether the card is gone (Customers).
"""

from live.live_registry import live

from apps.service.events import (
    ASSIGNMENT_EVENTS,
    CATEGORY_DELETED,
    CATEGORY_EVENTS,
    CATEGORY_UPDATED,
    CUSTOMER_GONE,
    CUSTOMER_RESTORED,
    GRANT_EVENTS,
    GRANT_GRANTED,
    PACKAGE_EVENTS,
    SESSION_EVENTS,
    SERVICE_EVENTS,
    SERVICE_UPDATED,
    SETTINGS_UPDATED,
    STAFF_MEMBER_EVENTS,
)
from apps.tax.events import CATEGORY_SWITCHED
from base.events import CUSTOM_FIELD_EVENTS

#: A service row shows its category's name; deleting the category leaves it without one.
CATEGORY_SHOWN = [CATEGORY_UPDATED, CATEGORY_DELETED]
#: A voucher sold shows its customer's name, or the date the card went (until it comes back from the separate copy).
CUSTOMER_NAMED = [*CUSTOMER_GONE, CUSTOMER_RESTORED, "customer.customer.updated"]

# A tax category switched off or on in Taxes decides whether a service can be charged (TAX-F21).
live("service.service.list", on=[*SERVICE_EVENTS, *CATEGORY_SHOWN, *CATEGORY_SWITCHED])
live("service.service.get", on=[*SERVICE_EVENTS, *CATEGORY_SHOWN, *CATEGORY_SWITCHED, *CUSTOM_FIELD_EVENTS])
live("service.service.list_for_sale", on=[*SERVICE_EVENTS, *CATEGORY_SHOWN, *CATEGORY_SWITCHED])
live("service.catalog.status", on=[*SERVICE_EVENTS, *CATEGORY_SWITCHED])
# Each category counts its offered services.
live("service.category.list", on=[*CATEGORY_EVENTS, *SERVICE_EVENTS])
live("service.category.get", on=[*CATEGORY_EVENTS, *SERVICE_EVENTS])
live("service.settings.get", on=[SETTINGS_UPDATED])
live(
    "service.assignment.list",
    on=[*ASSIGNMENT_EVENTS, *SERVICE_EVENTS, *STAFF_MEMBER_EVENTS],
)
live(
    "service.assignment.eligible",
    on=[*ASSIGNMENT_EVENTS, *SERVICE_EVENTS, *STAFF_MEMBER_EVENTS],
)
# A package counts its sales (and a deleted one shows once somebody bought it); its lines show the services.
live("service.package.list", on=[*PACKAGE_EVENTS, GRANT_GRANTED, *SERVICE_EVENTS])
live("service.package.get", on=[*PACKAGE_EVENTS, GRANT_GRANTED, *SERVICE_EVENTS])
live(
    "service.grant.list",
    on=[*GRANT_EVENTS, *SESSION_EVENTS, *PACKAGE_EVENTS, *CUSTOMER_NAMED],
)
live(
    "service.grant.list_orphans",
    on=[*GRANT_EVENTS, *SESSION_EVENTS, *PACKAGE_EVENTS, *CUSTOMER_NAMED],
)
# The till's voucher slot (SERVICE-F22): another till spending a session changes what is left.
live(
    "service.grant.tender_options",
    on=[*GRANT_EVENTS, *SESSION_EVENTS, *PACKAGE_EVENTS, *CUSTOMER_NAMED],
)
# A session names its customer and the professional who did it (hub#1236).
live(
    "service.movement.list",
    on=[*GRANT_EVENTS, *SESSION_EVENTS, SERVICE_UPDATED, *CUSTOMER_NAMED, *STAFF_MEMBER_EVENTS],
)
