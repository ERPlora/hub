"""The online booking app: the door through which a customer books herself, and the inbox where the business
confirms what she booked. The booking is an appointment of the diary (source «online»)."""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.meta import Category, Help, LiveAppConfig, Nav

#: Who books when nobody is signed in (the appointment's «created by»; its history says «the customer»).
ONLINE_ACTOR = "online booking"


class OnlineBookingConfig(LiveAppConfig):
    name = "apps.online_booking"
    label = "online_booking"
    blueprint_stays = {
        "Settings": "settings",
        "Booking": "history",
    }
    kind = "app"
    # With a context: Citas translates «Online booking» as one booking's origin («Reserva online»).
    verbose_name = pgettext_lazy("app name", "Online booking")
    icon = "ion:globe-outline"
    category = Category.PEOPLE
    premium = False
    # The public store's texts, which register_apps writes to shared.app.
    summary = _(
        "Let customers book themselves online, and confirm or cancel their bookings from one inbox."
    )
    description = _(
        "Online booking is your booking page: customers pick a service, a professional or anyone free, a day "
        "and a free time, leave their name and mobile, and the booking goes straight into your diary, confirmed "
        "or waiting for you to confirm it. Their link lets them see and cancel it within your cancellation "
        "policy. From the inbox you confirm, complete, mark no-shows and cancel; in the settings you choose the "
        "page's texts and colours, the booking rules and which services can be booked online."
    )
    verticals = ["hair_salon"]
    # The booking is an appointment (Citas); its customer is a card (Clientes); the catalog and who does each
    # service, Servicios and Personal.
    requires = ["appointment", "customer", "service", "staff"]
    default_auto_field = "django.db.models.BigAutoField"
    # ``public`` is the public door's (the page without a session, served by base); owner and admin hold it
    # too, to preview the page.
    permissions = {
        "online_booking.view_booking": _("View online bookings"),
        "online_booking.change_booking": _("Change bookings: complete, no-show and cancel"),
        "online_booking.confirm_booking": _("Confirm bookings"),
        "online_booking.delete_booking": _("Delete bookings"),
        "online_booking.manage_settings": _("Set up the booking page"),
        "online_booking.public": _("Try out the public booking page"),
    }
    # The page base's public door serves without a session at /p/<slug>/book: whoever opens it holds
    # ``online_booking.public`` and nothing else.
    public_actor = ONLINE_ACTOR
    public_pages = {"book": "online_booking.public"}
    # Keys are the customer roles as the SaaS sends them (``hub_`` prefix included).
    role_permissions = {
        "hub_owner": ["online_booking.*"],
        "hub_admin": ["online_booking.*"],
        "hub_manager": [
            "online_booking.view_booking",
            "online_booking.change_booking",
            "online_booking.confirm_booking",
        ],
        "hub_employee": ["online_booking.view_booking"],
    }
    # Positional (id, label, icon, path): scripts/app-icons.mjs reads every line starting with `icon =` as the
    # module's own icon.
    navigation = [
        Nav(
            "bookings",
            _("Bookings"),
            "ion:calendar-outline",
            "/online_booking/bookings",
            permission="online_booking.view_booking",
        ),
        Nav(
            "settings",
            _("Settings"),
            "ion:settings-outline",
            "/online_booking/settings",
            permission="online_booking.manage_settings",
        ),
    ]
    help = Help(
        flow_videos={
            "ONLINE_BOOKING-F01": {"es": ["yeM0K-_rEaY"], "en": ["msNJQYsx-rg"]},
            "ONLINE_BOOKING-F07": {"es": ["zY4sujWM2k8"], "en": ["f_w8NuRupjw"]},
            "ONLINE_BOOKING-F10": {"es": ["2m2VVG3G5I8"], "en": ["Jp682R2ZYFc"]},
            "ONLINE_BOOKING-F11": {"es": ["2m2VVG3G5I8"], "en": ["Jp682R2ZYFc"]},
        },
    )
