"""Ninja routes of base: each route calls exactly one operation and holds no logic. One router per area, mounted in the
order of ``ROUTERS``, which is the order of their routes in the OpenAPI document."""

from ninja import Router

from . import (
    access,
    apps,
    assistant,
    assistant_browser,
    business,
    catalog_images,
    custom_fields,
    data,
    files,
    home,
    list_export,
    locations,
    people,
    qr_cards,
    support,
    system,
)

ROUTERS = (
    home.router,
    apps.router,
    data.router,
    business.router,
    system.router,
    files.router,
    access.router,
    people.router,
    custom_fields.router,
    assistant.router,
    assistant_browser.router,
    locations.router,
    catalog_images.router,
    support.router,
    list_export.router,
    qr_cards.router,
)

# The areas' routers name no tags: ninja adds a child router's tags to its parent's, and base's routes would carry two.
router = Router(tags=["base"])
for area in ROUTERS:
    router.add_router("", area)
