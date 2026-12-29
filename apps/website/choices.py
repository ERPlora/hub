"""The labels of the closed lists the website keeps inside its JSON, where no field of its models holds them: the palette
and the background of the theme, what the catalog shows and the days of the opening hours (``schemas``). The app
declares them (``WebsiteConfig.choices``) so the assistant's card says each value by the word the editor shows, never
by its code; the public page says the days with the same ones (``render``). ``SECTION_LABELS`` names each section in
the save card's summary, and ``FIELD_LABELS`` each datum of a section that changes there. Each with the website's own context: a word another app translates its way never reaches them
(hub#661).
"""

from django.utils.text import format_lazy
from django.utils.translation import pgettext_lazy

PALETTE_LABELS = (
    ("ocean", pgettext_lazy("website", "Ocean")),
    ("forest", pgettext_lazy("website", "Forest")),
    ("terracotta", pgettext_lazy("website", "Terracotta")),
    ("slate", pgettext_lazy("website", "Slate")),
    ("rose", pgettext_lazy("website", "Rose")),
    ("sand", pgettext_lazy("website", "Sand")),
    ("midnight", pgettext_lazy("website", "Midnight")),
    ("olive", pgettext_lazy("website", "Olive")),
)
MODE_LABELS = (
    ("light", pgettext_lazy("website", "Light")),
    ("dark", pgettext_lazy("website", "Dark")),
    ("auto", pgettext_lazy("website", "Auto")),
)
SOURCE_LABELS = (
    ("inventory", pgettext_lazy("website", "Products")),
    ("service", pgettext_lazy("website", "Services")),
)
DAY_LABELS = (
    ("mon", pgettext_lazy("website", "Monday")),
    ("tue", pgettext_lazy("website", "Tuesday")),
    ("wed", pgettext_lazy("website", "Wednesday")),
    ("thu", pgettext_lazy("website", "Thursday")),
    ("fri", pgettext_lazy("website", "Friday")),
    ("sat", pgettext_lazy("website", "Saturday")),
    ("sun", pgettext_lazy("website", "Sunday")),
)
SECTION_LABELS = {
    "topbar": pgettext_lazy("assistant card", "Top bar"),
    "hero": pgettext_lazy("assistant card", "Header"),
    "about": pgettext_lazy("assistant card", "About us"),
    "catalog": pgettext_lazy("assistant card", "Catalog"),
    "gallery": pgettext_lazy("assistant card", "Gallery"),
    "reviews": pgettext_lazy("assistant card", "Google reviews"),
    "contact": pgettext_lazy("assistant card", "Contact"),
    "location": pgettext_lazy("assistant card", "Location"),
    "footer": pgettext_lazy("assistant card", "Footer"),
}

HEADING = pgettext_lazy("website", "Heading")
ADDRESS_LINE = pgettext_lazy("website", "Address line {n}")
#: Each datum of each section by the label the editor shows beside it, in its order; one inside another by its path
#: («socials.instagram») and each line of the address apart («address_lines.0»), as the editor asks them.
FIELD_LABELS = {
    "topbar": {"name": pgettext_lazy("website", "Business name"), "logo": pgettext_lazy("website", "Logo")},
    "hero": {
        "title": pgettext_lazy("website", "Title"),
        "tagline": pgettext_lazy("website", "Tagline"),
        "cover": pgettext_lazy("website", "Cover photo"),
    },
    "about": {"title": HEADING, "text": pgettext_lazy("website", "Text"), "image": pgettext_lazy("website", "Photo")},
    "catalog": {
        "title": HEADING,
        "source": pgettext_lazy("website", "What to show"),
        "category_ids": pgettext_lazy("website", "Categories"),
        "show_prices": pgettext_lazy("website", "Show prices"),
    },
    "gallery": {"title": HEADING, "images": pgettext_lazy("website", "Gallery photos")},
    "reviews": {"title": HEADING, "place_ref": pgettext_lazy("website", "Google Maps link or Place ID")},
    "contact": {
        "title": HEADING,
        "phone": pgettext_lazy("website", "Phone"),
        "whatsapp": pgettext_lazy("website", "WhatsApp"),
        "email": pgettext_lazy("website", "Email"),
        "socials.instagram": pgettext_lazy("website", "Instagram"),
        "socials.facebook": pgettext_lazy("website", "Facebook"),
        "socials.tiktok": pgettext_lazy("website", "TikTok"),
        "socials.x": pgettext_lazy("website", "X"),
        "hours": pgettext_lazy("website", "Opening hours"),
    },
    "location": {
        "title": HEADING,
        **{f"address_lines.{line}": format_lazy(ADDRESS_LINE, n=line + 1) for line in range(4)},
        "map_url": pgettext_lazy("website", "Map link"),
    },
    "footer": {"text": pgettext_lazy("website", "Footer text")},
}

#: Each closed list by the name of its datum in the schemas, as ``LiveAppConfig.choices`` takes them.
#: How the Google reviews of the page stand, in words its card's messages agree with.
REVIEWS_STATES = (
    ("empty", pgettext_lazy("google reviews state", "No link")),
    ("unavailable", pgettext_lazy("google reviews state", "Not available yet")),
    ("waiting", pgettext_lazy("google reviews state", "Waiting for Google")),
    ("failed", pgettext_lazy("google reviews state", "Google did not answer")),
    ("ready", pgettext_lazy("google reviews state", "Shown")),
)

CHOICES = {"palette": PALETTE_LABELS, "mode": MODE_LABELS, "source": SOURCE_LABELS, "day": DAY_LABELS, "state": REVIEWS_STATES}
