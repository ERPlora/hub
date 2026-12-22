"""Where the website's links to the business's other pages go («Chat», «Our menus», «Book»): the same for the published
page (``public_home``), the editor's preview and the pages that wear the site (``wear``, ``queries.look``)."""

from live.context import Scope

from apps.website import app_pages, booking_link, chat_button, menu_link


def links(scope: Scope, hub_address: str = "") -> dict[str, str]:
    """``chat``, ``menus`` and ``book`` on ``scope``'s website (``app_pages.address``, on ``hub_address`` for a website
    served on its own domain), each ``""`` while its page is not there."""
    return {
        "chat": app_pages.address(chat_button.PAGE, scope, hub_address),
        "menus": app_pages.address(menu_link.PAGE, scope, hub_address),
        "book": app_pages.address(booking_link.PAGE, scope, hub_address),
    }
