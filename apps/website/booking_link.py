"""«Book» on the published page, to Online booking's page while it takes bookings: in the bar, after «Our menus», and
first among the header's buttons (``app_pages`` asks it; with the page off, it answers that it does not exist)."""

from django.utils.translation import pgettext

from apps.website.app_pages import AppPage

PAGE = AppPage(app="online_booking", read="online_booking.public.page", permission="online_booking.public", path="book")


def view(url: str) -> dict[str, str]:
    """The link to ``url`` in the active language; none without ``url``."""
    return {"href": url, "label": pgettext("website", "Book")} if url else {}
