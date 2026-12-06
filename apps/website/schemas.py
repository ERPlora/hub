"""Input and output schemas of the website app (OpenAPI, 422 per field).

The content of a site is a closed set of fixed sections (``SECTIONS``), the same for the four templates: changing
the template changes one field and never the content. ``topbar`` (with its «Log in»), ``hero`` and ``footer`` are
always on the page and cannot hide; the other six carry ``hidden``. Every text is bounded, every link is ``https://``
and an image is the id of an upload, whose URL the server writes (``services.save_site``): nothing the owner types
becomes HTML, a script or a link of another scheme.
"""

from datetime import datetime
from typing import Annotated, Literal
from urllib.parse import urlsplit
from uuid import UUID

from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from ninja import Field, Schema
from pydantic import AfterValidator, ConfigDict, StringConstraints, field_validator, model_validator

from apps.website import reviews
from apps.website.logo import LogoFrom
from apps.website.palettes import own_colours
from base.allergens import AllergensOut
from base.schemas.public_images import ImageType


#: The fixed sections, in the order every template paints them.
SECTIONS = ("topbar", "hero", "about", "catalog", "gallery", "reviews", "contact", "location", "footer")
#: The templates, the id the owner picks (``templates/website/templates/<id>.html``).
TEMPLATES = ("classic", "modern", "minimal", "bold")
#: The palettes (``palettes.json``) in the editor's order; the owner may change any one's two colours.
PALETTE_IDS = ("ocean", "forest", "terracotta", "slate", "rose", "sand", "midnight", "olive")
#: The page's colour mode: light, dark, or auto (the visitor's device decides; ``frontend/website.ts``).
MODES = ("light", "dark", "auto")
#: Where the catalog comes from: the products of Inventory or the services of Services.
CATALOG_SOURCES = ("inventory", "service")
#: The days of the opening hours, Monday first.
DAYS = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")
MAX_CATEGORIES = 50
#: The most photos the gallery shows.
MAX_GALLERY_IMAGES = 12

Template = Literal["classic", "modern", "minimal", "bold"]
PaletteId = Literal["ocean", "forest", "terracotta", "slate", "rose", "sand", "midnight", "olive"]
Mode = Literal["light", "dark", "auto"]
CatalogSource = Literal["inventory", "service"]
Day = Literal["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
PriceKind = Literal["fixed", "from", "hourly", "free", "none"]
StarKind = Literal["on", "half", "off"]
ReviewsState = Literal["empty", "unavailable", "waiting", "failed", "ready"]

NOT_HTTPS = _("Enter a link that starts with https://.")
NOT_A_PHONE = _("Enter a phone number: digits, spaces and an optional + in front.")
#: Said with the app's context: Equipo, loaded before, says the same English as Django does («Introduzca…»), not as this
#: editor speaks (hub#661).
NOT_AN_EMAIL = pgettext_lazy("website", "Enter a valid email address.")
SAME_TIMES = _("The opening and the closing time cannot be the same.")
DAY_TWICE = _("Each day can only appear once.")
NOT_A_PLACE = _("Paste the link of your business on Google Maps, or its Place ID.")


def _text(max_length: int):
    return Annotated[str, StringConstraints(strip_whitespace=True, max_length=max_length)]


def _https(value: str) -> str:
    """``value`` when it is an ``https://`` link with a host and nothing that could break out of an attribute."""
    if not value:
        return value
    parts = urlsplit(value)
    if (
        parts.scheme != "https"
        or not parts.netloc
        or any(char.isspace() or char in "\"'<>`\\" for char in value)
    ):
        raise ValueError(str(NOT_HTTPS))
    return value


def _phone(value: str) -> str:
    """``value`` when it is 6 to 15 digits with spaces, dashes or brackets, and a ``+`` only in front."""
    if not value:
        return value
    digits = sum(char.isdigit() for char in value)
    allowed = all(char.isdigit() or char in " +-()" for char in value)
    if not allowed or not 6 <= digits <= 15 or "+" in value[1:]:
        raise ValueError(str(NOT_A_PHONE))
    return value


def _email(value: str) -> str:
    if value:
        try:
            validate_email(value)
        except DjangoValidationError:
            raise ValueError(str(NOT_AN_EMAIL)) from None
    return value


def _place_ref(value: str) -> str:
    """``value`` when it names a place on Google Maps (``reviews.parse``): a Place ID, a Maps link or a share link."""
    if value:
        try:
            reviews.parse(value)
        except ValueError:
            raise ValueError(str(NOT_A_PLACE)) from None
    return value


Text80 = _text(80)
Text120 = _text(120)
Text160 = _text(160)
Text200 = _text(200)
HttpsUrl = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500), AfterValidator(_https)]
Phone = Annotated[str, StringConstraints(strip_whitespace=True, max_length=24), AfterValidator(_phone)]
Email = Annotated[str, StringConstraints(strip_whitespace=True, max_length=254), AfterValidator(_email)]
HexColor = Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, pattern=r"^#[0-9a-fA-F]{6}$")]
Clock = Annotated[str, StringConstraints(pattern=r"^([01][0-9]|2[0-3]):[0-5][0-9]$")]
PlaceRef = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500), AfterValidator(_place_ref)]


#: The mark of an uploaded image: the assistant's card says it by the name of its file (``website.image.get``).
AN_IMAGE = {"refers": {"read": "website.image.get", "by": "id", "name": "name"}}
#: The mark of a category of the catalog: by its name, among Inventory's or Services' (``website.category.get``).
A_CATEGORY = {"refers": {"read": "website.category.get", "by": "id", "name": "name"}}


class Strict(Schema):
    """A part of the content: nothing beyond its fields."""

    model_config = ConfigDict(extra="forbid")


# The content


class ImageRef(Strict):
    """An uploaded image (``website.image.upload``): its id; the server writes its URL on every save and the name of its
    file on every read."""

    id: UUID = Field(description="The image's id, as website.image.upload answered it.", json_schema_extra=AN_IMAGE)
    url: str = Field("", max_length=300, description="Where the Hub serves it; written by the server.")
    name: str = Field(
        "",
        max_length=200,
        description="The name of the file it was uploaded with, which is how the person calls it; written by the "
        "server on every read, never kept.",
    )


class CustomColours(Strict):
    """The owner's two colours over the chosen palette's; the page, the bands and the text are derived from them
    (``palettes``)."""

    primary: HexColor = Field(description="The main colour (#rrggbb): buttons, links and the bold header.")
    accent: HexColor = Field(description="The second colour (#rrggbb): prices and details.")


class Theme(Strict):
    palette: PaletteId = Field(
        "ocean",
        description="One of the curated palettes (ocean, forest, terracotta, slate, rose, sand, midnight, olive), "
        "each with a light and a dark version.",
    )
    custom: CustomColours | None = Field(
        None,
        description="The owner's main and second colour over the palette's own; null = the palette's colours "
        "(«Reset colours»). The palette's own pair is stored as null.",
    )
    mode: Mode = Field("auto", description="light, dark, or auto: the visitor's device decides.")

    @model_validator(mode="after")
    def _own_colours_are_no_override(self) -> "Theme":
        if self.custom is not None and self.custom.model_dump() == own_colours(self.palette):
            self.custom = None
        return self


class TopbarSection(Strict):
    """Always on the page: the business's logo (uploaded in Settings › Business), its name and «Log in» (to
    /auth/login)."""

    name: Text80 = Field("", description="The business's name, as the page shows it.")

    @model_validator(mode="before")
    @classmethod
    def _logo_of_before(cls, data: object) -> object:
        # The bar had a logo of its own: an editor opened before, a backup file or the code of before while an update
        # migrates still send it, and the draft is kept without it rather than refused.
        return {key: value for key, value in data.items() if key != "logo"} if isinstance(data, dict) else data


class HeroSection(Strict):
    """Always on the page: the big title under the top bar."""

    title: Text80 = Field("", description="The page's big title.")
    tagline: Text160 = Field("", description="A line under the title.")
    cover: ImageRef | None = Field(None, description="The cover photo.")


class AboutSection(Strict):
    hidden: bool = Field(False, description="True: not on the page.")
    title: Text80 = Field("", description="The section's heading; empty: its usual heading, in the visitor's language.")
    text: Annotated[str, StringConstraints(strip_whitespace=True, max_length=4000)] = Field(
        "", description="A few words about the business, in Markdown (no HTML)."
    )
    image: ImageRef | None = Field(None, description="A photo beside the text.")


class CatalogSection(Strict):
    hidden: bool = Field(False, description="True: not on the page.")
    title: Text80 = Field(
        "", description="The section's heading; empty: its usual heading for what it shows, in the visitor's language."
    )
    source: CatalogSource | None = Field(
        None, description="inventory (the products on sale) or service (the offered services); none = no catalog."
    )
    category_ids: list[Annotated[UUID, Field(json_schema_extra=A_CATEGORY)]] = Field(
        default_factory=list,
        max_length=MAX_CATEGORIES,
        description="Only these categories of the source; empty = every category.",
    )
    show_prices: bool = Field(True, description="Whether the page shows the prices.")


class GallerySection(Strict):
    hidden: bool = Field(False, description="True: not on the page.")
    title: Text80 = Field("", description="The section's heading; empty: its usual heading, in the visitor's language.")
    images: list[ImageRef] = Field(
        default_factory=list,
        max_length=MAX_GALLERY_IMAGES,
        description="Up to 12 uploaded photos (website.image.upload), in the order the page shows them; empty = no "
        "gallery.",
    )


class ReviewsSection(Strict):
    hidden: bool = Field(False, description="True: not on the page.")
    title: Text80 = Field("", description="The section's heading; empty: its usual heading, in the visitor's language.")
    place_ref: PlaceRef = Field(
        "",
        description="The business on Google Maps: the link of its page there (the address bar's or the Share button's) "
        "or its Place ID; the page shows its Google rating and reviews. Empty = no reviews.",
    )


class Socials(Strict):
    instagram: HttpsUrl = Field("", description="The Instagram profile (https://…).")
    facebook: HttpsUrl = Field("", description="The Facebook page (https://…).")
    tiktok: HttpsUrl = Field("", description="The TikTok profile (https://…).")
    x: HttpsUrl = Field("", description="The X profile (https://…).")


class Interval(Strict):
    opens: Clock = Field(description="HH:MM.")
    closes: Clock = Field(description="HH:MM; earlier than opens = after midnight.")

    @model_validator(mode="after")
    def _not_empty(self) -> "Interval":
        if self.opens == self.closes:
            raise ValueError(str(SAME_TIMES))
        return self


class DayHours(Strict):
    day: Day = Field(description="mon … sun.")
    intervals: list[Interval] = Field(default_factory=list, max_length=3, description="Empty = closed that day.")


class ContactSection(Strict):
    hidden: bool = Field(False, description="True: not on the page.")
    title: Text80 = Field("", description="The section's heading; empty: its usual heading, in the visitor's language.")
    phone: Phone = Field("", description="Phone number.")
    whatsapp: Phone = Field("", description="WhatsApp number, with its country code.")
    email: Email = Field("", description="Email address.")
    socials: Socials = Field(default_factory=Socials, description="Social profiles.")
    hours: list[DayHours] = Field(
        default_factory=list, max_length=7, description="Opening hours, one row per day; empty = not shown."
    )

    @field_validator("hours")
    @classmethod
    def _one_row_per_day(cls, hours: list[DayHours]) -> list[DayHours]:
        days = [row.day for row in hours]
        if len(days) != len(set(days)):
            raise ValueError(str(DAY_TWICE))
        return sorted(hours, key=lambda row: DAYS.index(row.day))


class LocationSection(Strict):
    hidden: bool = Field(False, description="True: not on the page.")
    title: Text80 = Field("", description="The section's heading; empty: its usual heading, in the visitor's language.")
    address_lines: list[Text120] = Field(default_factory=list, max_length=4, description="The address, line by line.")
    map_url: HttpsUrl = Field("", description="A map link (https://…), opened in a new tab.")


class FooterSection(Strict):
    """Always on the page: the name, this text and «Log in»."""

    text: Text200 = Field("", description="A short line at the bottom (e.g. the legal name).")


class Content(Strict):
    topbar: TopbarSection = Field(
        default_factory=TopbarSection,
        description="The bar on top: the business's name (always shown); its logo is the business's, uploaded in "
        "Settings › Business.",
    )
    hero: HeroSection = Field(
        default_factory=HeroSection, description="The header: the big title, a tagline and a cover photo (always shown)."
    )
    about: AboutSection = Field(default_factory=AboutSection, description="About us: a few words and a photo.")
    catalog: CatalogSection = Field(
        default_factory=CatalogSection, description="The products or services the page lists, with their prices."
    )
    gallery: GallerySection = Field(
        default_factory=GallerySection, description="A grid of up to 12 photos (the work, the place, the team)."
    )
    reviews: ReviewsSection = Field(
        default_factory=ReviewsSection, description="The business's rating and reviews on Google, read by the Hub."
    )
    contact: ContactSection = Field(
        default_factory=ContactSection, description="Phone, WhatsApp, email, social profiles and opening hours."
    )
    location: LocationSection = Field(default_factory=LocationSection, description="The address and a map link.")
    footer: FooterSection = Field(default_factory=FooterSection, description="The line at the bottom (always shown).")


# The catalog, as the page paints it


class CatalogItemOut(AllergensOut):
    name: str
    price: int | None = Field(description="In cents; none = no price shown.")
    price_kind: PriceKind = Field(description="fixed, from, hourly, free or none.")
    minutes: int | None = Field(None, description="A service's duration.")
    price_label: str = Field("", description="The price as the page prints it, in the visitor's language.")
    description: str = Field("", description="A product's description; empty for a service.")
    image_url: str = Field("", description="Where its photo is served; empty: none (the page shows its initial).")
    allergens_label: str = Field("", description="«Allergens: Gluten, Milk» in the visitor's language; empty: none.")


class CatalogGroupOut(Schema):
    name: str = Field(description="The category; empty = items without one.")
    items: list[CatalogItemOut]


class CatalogOut(Schema):
    source: CatalogSource | None
    show_prices: bool
    groups: list[CatalogGroupOut]


# Google's reviews, as the page and the editor show them


class ReviewOut(Schema):
    author: str
    author_uri: str = Field(description="The author's profile on Google Maps; empty = none.")
    initial: str
    stars: list[StarKind]
    stars_label: str = Field(description="«5 out of 5 stars», in the visitor's language.")
    text: str = Field(description="The review as written, cut to 280 characters.")
    full_text: str = Field(description="The whole review when text was cut; empty otherwise.")
    when: str = Field(description="How long ago it was written, in the visitor's language.")
    uri: str = Field(description="The review on Google Maps.")


class ReviewsOut(Schema):
    available: bool = Field(description="False: nothing to show (no place, hidden, or nothing from Google yet).")
    rating_label: str = Field("", description="The rating as the page prints it («4,7»).")
    stars: list[StarKind] = Field(default_factory=list, description="Five stars, rounded to the nearest half.")
    stars_label: str = ""
    count_label: str = Field("", description="«128 reviews on Google», in the visitor's language.")
    maps_uri: str = Field("", description="The place on Google Maps.")
    write_uri: str = Field("", description="Google's page to write a review of the place.")
    reviews: list[ReviewOut] = Field(default_factory=list, description="Up to five, most relevant first.")


class ReviewsStatusOut(Schema):
    state: ReviewsState = Field(
        description="empty (no place), waiting (Google not asked yet), failed (Google's last answer was a failure), "
        "unavailable (this server cannot ask Google) or ready."
    )
    rating: float | None = None
    count: int = 0
    fetched_at: datetime | None = Field(None, description="When Google answered what is shown.")


# Inputs


class NoIn(Schema):
    pass


class SaveIn(Strict):
    template: Template = Field(description="classic, modern, minimal or bold.")
    theme: Theme = Field(default_factory=Theme, description="The page's colours (a palette) and its mode.")
    content: Content = Field(default_factory=Content, description="What each section says; the same in any template.")


class CategoriesIn(Schema):
    source: CatalogSource = Field(description="inventory or service.")


class ImageIn(Schema):
    id: UUID = Field(description="An image uploaded for the website.")


class CategoryIn(Schema):
    id: UUID = Field(description="A category of Inventory's products or of Services' services.")


class QrIn(Schema):
    format: Literal["png", "svg"] = Field("png", description="png (to print) or svg (to scale).")
    target: Literal["page", "catalog"] = Field(
        "page", description="page (the website's address) or catalog (that address, right at its catalog)."
    )


# Outputs


class SiteOut(Schema):
    template: Template
    theme: Theme
    content: Content
    published_version: int = Field(description="0 = never published.")
    published_at: datetime | None
    is_live: bool = Field(description="True: visitors see the published version on the hub's address.")
    has_changes: bool = Field(description="True: the draft differs from what is published.")
    updated_at: datetime | None
    public_url: str = Field(description="The hub's public address, where the site is.")
    reviews: ReviewsStatusOut = Field(description="Whether Google's rating and reviews of the draft's place are there.")
    logo_url: str = Field(description="The logo the page's top bar shows; empty = none.")
    logo_from: LogoFrom = Field(description="business (Settings › Business), site (its own of before) or none.")


class CategoryOut(Schema):
    id: UUID
    name: str


class ImageNameOut(Schema):
    id: UUID
    name: str = Field(
        description="The name of the file it was uploaded with; for an upload of before hub#679, its format and size "
        "(«PNG 1200 × 800»)."
    )


class ImageFileOut(Schema):
    id: UUID
    name: str = Field(description="The name of the file it was uploaded with.")
    content_type: ImageType
    data_base64: str = Field(description="The file as it was uploaded, in base64.")


class CategoriesOut(Schema):
    categories: list[CategoryOut] = Field(description="The source's categories, in their order.")


class PreviewOut(Schema):
    html: str = Field(description="The draft, rendered as visitors would see it.")


class PublicationOut(Schema):
    published_version: int
    published_at: datetime | None
    is_live: bool


class ImageOut(Schema):
    id: UUID
    url: str
    content_type: ImageType
    width: int
    height: int
    size: int


class QrOut(Schema):
    format: Literal["png", "svg"]
    url: str = Field(description="The address the QR opens.")
    content_type: str
    filename: str
    content_base64: str


class PublicSiteOut(Schema):
    version: int
    published_at: datetime | None
    template: Template
    theme: Theme
    content: Content = Field(description="What visitors see; a hidden section comes empty.")
    logo_url: str = Field(description="The logo the page's top bar shows; empty = none.")
