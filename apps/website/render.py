"""``render_site``: a site's page, the same for the public home (``public_home``) and the editor's preview.

The template is one of four Django templates (``templates/website/templates/<id>.html``, each with its own header and
section frames, in Bootstrap 5.3's classes only) that share one partial per body section
(``templates/website/sections/``), their bar and footer (``templates/website/_topbar.html``, ``_footer.html``, each saying
its own classes) and ``templates/website/base.html``. The theme's palette is written as Bootstrap's
CSS variables for light and for dark (``_theme``, from ``palettes``); the content and the theme are
validated again before painting (a row written by hand cannot smuggle markup), and every text goes through Django's
escaping or, for ``about.text``, through ``live.markdown`` (nh3). The page carries no nonce, no inline script and no
CSRF token: it is rendered without a request so its HTML can be cached and shared (``public_home``), and its only
script is the public bundle, ``frontend/website.ts``. The chrome (« Log in », the days, the headings) speaks the
visitor's language; what the owner wrote is shown as written.

The catalog is painted from a snapshot (``published_content["catalog"]``, or the preview's fresh read) in a block the
bundle refreshes (``data-ep-block="catalog"``); :func:`catalog_view` prices it for the language in the business's
currency (the caller asks ``base.operations.business_currency``: the snapshot keeps the bare price, in the currency's
minor unit, so a page painted after the business's country changes is in the new one), and the public catalog API
answers the same shape.

The header invites to write (WhatsApp, else the contact section) and to come (the address), and the opening hours
mark today, the business's own day (:func:`local_day`, in the hub's time zone; the deployment's when it has none): the caller
passes it, and the public home keeps one page per day.
"""

import datetime as dt
import math
import re
from html import escape
from urllib.parse import quote

from babel.numbers import format_decimal
from django.template.loader import render_to_string
from django.utils import timezone, translation
from django.utils.timesince import timesince
from django.utils.translation import gettext, ngettext, pgettext
from live.markdown import render_markdown

from apps.website.booking_link import view as book_view
from apps.website.chat_button import view as chat_view
from apps.website.choices import DAY_LABELS
from apps.website.look import letters_css
from apps.website.menu_link import view as menus_view
from apps.website.palettes import BLACK, WHITE, mix, resolve, rgb
from apps.website.schemas import DAYS, TEMPLATES, Content, Theme
from base.allergens import names as allergen_names
from base.business import money_text, per_unit_price, zone_of

#: The sections between the hero and the footer, in their order.
BODY_SECTIONS = ("about", "catalog", "gallery", "reviews", "contact", "location")
#: Google's page to write a review of a place (its Place ID after it).
WRITE_REVIEW_URL = "https://search.google.com/local/writereview?placeid="
#: Where the team signs in on a hub's own address (``base.auth_views``).
LOGIN_PATH = "auth/login"
#: The longest review text a card shows; the whole text goes in its title.
REVIEW_CHARS = 280


def local_day(time_zone: str = "", now: dt.datetime | None = None) -> str:
    """Today (``mon`` … ``sun``) where the business is: in ``time_zone`` (the hub's), or in the deployment's when it has
    none or names none that exists."""
    return DAYS[(now or timezone.now()).astimezone(zone_of(time_zone)).weekday()]


def _eyebrows() -> dict[str, str]:
    """The small line over each section's heading."""
    return {
        "about": pgettext("website", "Who we are"),
        "catalog": pgettext("website", "What we offer"),
        "gallery": pgettext("website", "Take a look"),
        "reviews": pgettext("website", "Google reviews"),
        "contact": pgettext("website", "Get in touch"),
        "location": pgettext("website", "Visit us"),
    }


def _day_names() -> dict[str, str]:
    return {day: str(label) for day, label in DAY_LABELS}


def render_site(template: str, theme: dict, content: dict, lang: str, **options) -> str:
    """The page of ``template`` (:func:`site_context` says what it takes), its chrome in ``lang``."""
    context = site_context(template, theme, content, lang, **options)
    with translation.override(lang):
        return render_to_string(f"website/templates/{template}.html", context)


def site_context(  # noqa: PLR0913
    template: str,
    theme: dict,
    content: dict,
    lang: str,
    *,
    name: str,
    currency: str,
    catalog: dict | None = None,
    preview: bool = False,
    today: str | None = None,
    reviews: dict | None = None,
    hub_address: str = "",
    canonical: str = "",
    links: dict[str, str] | None = None,
) -> dict:
    """What the page of ``template`` paints with ``theme`` and ``content`` in ``lang``, of the business that goes by
    ``name`` when its bar names nobody (the one Settings › Business shows, or its address's slug when it has none, as a demo).

    ``currency`` is the business's (ISO 4217), its catalog's prices'; ``catalog`` is the snapshot the catalog section paints; ``preview`` marks the editor's preview (not indexed,
    links inert, the chat's button one of them, no refresh); ``today`` (``mon`` … ``sun``, :func:`local_day`) is marked in the opening hours;
    ``reviews`` is Google's answer for the reviews section's place (``apps.website.reviews``), or ``None``.
    ``hub_address`` is the business's own address (``https://<slug>.<domain>/``) when the page is painted for its own
    domain (``public_home``), where neither ``/auth`` nor ``/api`` is: «Log in» goes there and nothing refreshes.
    ``canonical`` is the page's main address, which its head tells search engines (``rel="canonical"``,
    ``public_home``, hub#818); without one, as in the preview, it names none.
    ``links`` are where the page's links to the business's other pages go (``app_pages``): ``chat``, its round button
    (``chat_button``, in a window on the business's address and a link on its own domain), ``menus``, in the bar and
    the footer (``menu_link``), and ``book``, in the bar and first in the header (``booking_link``); without one, that
    link is not there.
    Raises ``ValueError`` for an unknown template or an invalid theme or content.
    """
    if template not in TEMPLATES:
        raise ValueError(f"Unknown website template {template!r}.")
    valid_theme = Theme.model_validate(theme or {})
    valid_content = Content.model_validate(content or {})
    links = links or {}
    with translation.override(lang):
        body = _body(valid_content, catalog, currency, today, reviews, preview)
        book = book_view(links.get("book", ""))
        site_name = valid_content.topbar.name or name
        context = {
            "lang": lang,
            "template": template,
            "preview": preview,
            "login_url": f"{hub_address}{LOGIN_PATH}" if hub_address else f"/{LOGIN_PATH}",
            "static": bool(hub_address),
            "canonical": canonical,
            "theme": _theme(valid_theme, template),
            "site_name": site_name,
            # The letter on the header's gradient when there is no cover.
            "initial": site_name[:1].upper(),
            "icon": _icon(valid_content, site_name, valid_theme),
            "content": valid_content,
            "body": body,
            "ctas": _calls_to_action(body, book),
            "chat": chat_view(links.get("chat", ""), site_name, window=not (hub_address or preview)),
            "menus": menus_view(links.get("menus", "")),
            "book": book,
        }
    return context


def section_links(content: dict, catalog: dict | None, currency: str, reviews: dict | None) -> list[dict[str, str]]:
    """The sections the published page shows, as the bar and the footer of the business's other public pages link to
    them (``/#<section>``, with their heading in the active language): the same ones as the page's own bar."""
    sections = _body(Content.model_validate(content), catalog, currency, None, reviews)
    return [{"href": f"/#{section['name']}", "label": section["data"]["title"]} for section in sections]


def _icon(content: Content, site_name: str, theme: Theme) -> str:
    """The page's own icon: the logo, or the name's initial on the palette's main colour (an SVG in a ``data:`` URL).

    Named so the browser never asks the hub for ``/favicon.ico``, which is no page of the website."""
    if content.topbar.logo is not None and content.topbar.logo.url:
        return content.topbar.logo.url
    colours = resolve(theme.palette, theme.custom.model_dump() if theme.custom else None)["light"]
    svg = (
        "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'>"
        f"<rect width='64' height='64' rx='14' fill='{colours['primary']}'/>"
        "<text x='32' y='44' font-family='system-ui,sans-serif' font-size='36' font-weight='700' "
        f"text-anchor='middle' fill='{colours['on_primary']}'>{escape(site_name[:1].upper())}</text></svg>"
    )
    return "data:image/svg+xml," + quote(svg, safe="")


def _calls_to_action(body: list[dict], book: dict[str, str]) -> list[dict]:
    """The header's buttons: ``book`` first, while the business takes bookings online, then write (WhatsApp, else the
    contact section) and come (the address); without any of them, the first section shown; with nothing, none."""
    shown = {section["name"]: section["data"] for section in body}
    ctas = [{**book, "whatsapp": False}] if book else []
    if "contact" in shown:
        whatsapp = shown["contact"]["whatsapp_href"]
        ctas.append(
            {"href": whatsapp, "label": pgettext("website", "Chat on WhatsApp"), "whatsapp": True}
            if whatsapp
            else {"href": "#contact", "label": pgettext("website", "Contact us"), "whatsapp": False}
        )
    if "location" in shown:
        ctas.append({"href": "#location", "label": pgettext("website cta", "Find us"), "whatsapp": False})
    if not ctas and body:
        ctas.append({"href": f"#{body[0]['name']}", "label": body[0]["data"]["title"], "whatsapp": False})
    return ctas


def catalog_view(catalog: dict | None, currency: str) -> dict:
    """``catalog`` (a snapshot) with each item's price label in the active language and in ``currency``, the
    business's; ``{}`` without a source."""
    if not catalog or not catalog.get("source"):
        return {}
    show_prices = bool(catalog.get("show_prices", True))
    groups = [
        {
            "name": group.get("name", ""),
            "items": [
                {
                    "name": item["name"],
                    "price": item.get("price") if show_prices else None,
                    "price_kind": item.get("price_kind", "none") if show_prices else "none",
                    "minutes": item.get("minutes"),
                    "price_label": price_label(item, currency) if show_prices else "",
                    "description": item.get("description", ""),
                    "image_url": item.get("image_url", ""),
                    "allergens": item.get("allergens", []),
                    "allergens_label": allergens_label(item.get("allergens", [])),
                }
                for item in group.get("items", [])
            ],
        }
        for group in catalog.get("groups", [])
    ]
    return {"source": catalog["source"], "show_prices": show_prices, "groups": groups}


def allergens_label(codes: list[str]) -> str:
    """«Allergens: Gluten, Milk» in the active language, as the till's screens say them; nothing without one."""
    named = allergen_names(codes)
    return pgettext("website", "Allergens: %(names)s") % {"names": named} if named else ""


def price_label(item: dict, currency: str) -> str:
    """How the page prints an item's price in ``currency``: «€15.00», «€32.00 / kg», «From €40.00», «€20.00 / hour»,
    «Free» or nothing. The price is in the currency's minor unit (as Sales reads it): 1500 is €15.00, ¥1,500 or
    1.500 KWD. A copy published before products said what their price is for prices them by the unit."""
    kind, price = item.get("price_kind", "none"), item.get("price")
    if kind == "free":
        return pgettext("website price", "Free")
    if kind == "none" or price is None:
        return ""
    amount = money_text(price, currency)
    if kind == "from":
        return gettext("From %(price)s") % {"price": amount}
    if kind == "hourly":
        return gettext("%(price)s / hour") % {"price": amount}
    return per_unit_price(amount, item.get("price_quantity", 1), item.get("pricing_unit", ""))


# The parts of the page


def _theme(theme: Theme, template: str) -> dict[str, str]:
    """The page's mode, its palette as Bootstrap's CSS variables, for light and for dark, and its template's letters
    (``base.html``).

    ``auto`` paints light first: the public bundle sets ``data-bs-theme`` from the visitor's device and follows it."""
    colours = resolve(theme.palette, theme.custom.model_dump() if theme.custom else None)
    blocks = "".join(
        f"html[data-bs-theme={mode}],html [data-bs-theme={mode}]{{{'color-scheme:dark;' if mode == 'dark' else ''}"
        + "".join(f"{name}:{value};" for name, value in _variables(colours[mode]).items())
        + "}"
        for mode in ("light", "dark")
    )
    return {
        "mode": theme.mode,
        "first_paint": "light" if theme.mode == "auto" else theme.mode,
        "color_scheme": "light dark" if theme.mode == "auto" else theme.mode,
        "css": blocks + letters_css(template),
    }


def _variables(colours: dict[str, str]) -> dict[str, str]:
    """One mode's colours as the Bootstrap 5.3 variables they set; ``--ws-*`` for what Bootstrap has no variable of
    (the text on the main and the second colour, the main colour's hover). Every value is a validated ``#rrggbb``."""
    shade = BLACK if colours["on_primary"] == WHITE else WHITE
    variables = {
        "--bs-primary": colours["primary"],
        "--bs-secondary": colours["accent"],
        "--bs-body-bg": colours["bg"],
        "--bs-body-color": colours["text"],
        "--bs-emphasis-color": colours["text"],
        "--bs-secondary-color": colours["muted"],
        "--bs-tertiary-color": colours["muted"],
        "--bs-secondary-bg": colours["surface"],
        "--bs-tertiary-bg": colours["surface"],
        "--bs-link-color": colours["link"],
        "--bs-link-hover-color": colours["link_hover"],
    }
    variables = {
        **{key: value for name, colour in variables.items() for key, value in ((name, colour), (f"{name}-rgb", rgb(colour)))},
        "--bs-border-color": colours["border"],
        "--bs-primary-bg-subtle": colours["primary_subtle"],
        "--bs-primary-border-subtle": colours["primary_border_subtle"],
        "--bs-primary-text-emphasis": colours["link"],
        "--bs-focus-ring-color": f"rgba({rgb(colours['primary'])},.35)",
        "--ws-on-primary": colours["on_primary"],
        "--ws-on-accent": colours["on_accent"],
        "--ws-primary-hover": mix(shade, colours["primary"], 0.15),
        "--ws-primary-active": mix(shade, colours["primary"], 0.25),
    }
    return variables


def _body(  # noqa: PLR0913, PLR0917
    content: Content,
    catalog: dict | None,
    currency: str,
    today: str | None,
    reviews: dict | None = None,
    preview: bool = False,
) -> list[dict]:
    """The sections between the hero and the footer that are shown and have something to show."""
    eyebrows = _eyebrows()
    body = []
    for name in BODY_SECTIONS:
        section = getattr(content, name)
        if section.hidden:
            continue
        if name == "catalog":
            data = _catalog(section, catalog, currency)
        elif name == "contact":
            data = _contact(section, today)
        elif name == "reviews":
            data = _reviews(section, reviews, preview)
        else:
            data = {"about": _about, "gallery": _gallery, "location": _location}[name](section)
        if data is not None:
            data["eyebrow"] = eyebrows[name]
            body.append({"name": name, "partial": f"website/sections/{name}.html", "data": data})
    return body


def _keep_lines(text: str) -> str:
    """``text`` with every line break somebody typed inside a paragraph as Markdown's hard one: two spaces before it."""
    return re.sub(r"(?<=\S)[ \t\r]*\n(?=[ \t]*\S)", "  \n", text)


def _about(section) -> dict | None:
    if not section.text and section.image is None:
        return None
    return {
        "title": section.title or pgettext("website", "About us"),
        "html": render_markdown(_keep_lines(section.text)),
        "image": section.image,
    }


def _gallery(section) -> dict | None:
    if not section.images:
        return None
    return {"title": section.title or pgettext("website", "Gallery"), "images": section.images}


def _reviews(section, payload: dict | None, preview: bool) -> dict | None:
    """The reviews section: Google's rating and reviews of the owner's place; without them, nothing on the page and a
    hint in the preview."""
    if not section.place_ref:
        return None
    title = section.title or pgettext("website", "What our customers say")
    view = reviews_view(payload)
    if view is None:
        return {"title": title, "hint": True} if preview else None
    return {"title": title, "hint": False, **view}


def stars(rating: float | None) -> list[str]:
    """Five stars for ``rating``, rounded to the nearest half: ``on``, ``half`` or ``off`` each; none without one."""
    if rating is None:
        return []
    halves = min(10, max(0, math.floor(rating * 2 + 0.5)))
    return ["on" if halves >= 2 * star else "half" if halves == 2 * star - 1 else "off" for star in range(1, 6)]


def reviews_view(payload: dict | None) -> dict | None:
    """Google's answer as the page shows it, in the active language: the rating, its stars and the count, the links to
    the place and to write a review, and each review's card; ``None`` when Google gave neither a rating nor a review."""
    if not payload or (payload.get("rating") is None and not payload.get("reviews")):
        return None
    locale = translation.to_locale(translation.get_language() or "en")
    rating = payload.get("rating")
    rating_label = format_decimal(rating, format="0.0", locale=locale) if rating is not None else ""
    count = int(payload.get("count") or 0)
    return {
        "rating_label": rating_label,
        "stars": stars(rating),
        "stars_label": _stars_label(rating_label) if rating_label else "",
        "count_label": ngettext("%(count)s review on Google", "%(count)s reviews on Google", count)
        % {"count": format_decimal(count, locale=locale)},
        "maps_uri": payload.get("maps_uri", ""),
        "write_uri": WRITE_REVIEW_URL + quote(payload.get("place_id", ""), safe=""),
        "reviews": [_review(review) for review in payload.get("reviews", [])[:5]],
    }


def _stars_label(rating: str) -> str:
    return gettext("%(rating)s out of 5 stars") % {"rating": rating}


def _review(review: dict) -> dict:
    """One review's card: its author (and initial), its stars, its text cut to :data:`REVIEW_CHARS` (the whole of it
    in ``full_text`` when cut), when it was written and the link to it on Google Maps."""
    author = review.get("author") or pgettext("website", "A Google user")
    text = review.get("text", "")
    shown = text
    if len(text) > REVIEW_CHARS:
        cut = text[:REVIEW_CHARS]
        shown = (cut.rsplit(" ", 1)[0] if " " in cut else cut).rstrip(" ,.;:") + "…"
    rating = int(review.get("rating") or 0)
    return {
        "author": author,
        "author_uri": review.get("author_uri", ""),
        "initial": author[:1].upper(),
        "stars": stars(rating),
        "stars_label": _stars_label(str(rating)),
        "text": shown,
        "full_text": text if shown != text else "",
        "when": _ago(review.get("time", "")),
        "uri": review.get("uri", ""),
    }


def _ago(moment: str) -> str:
    """How long ago ``moment`` (ISO 8601) was, in the active language («2 months ago»); ``""`` without one."""
    try:
        when = dt.datetime.fromisoformat(moment)
    except TypeError, ValueError:
        return ""
    if when.tzinfo is None:
        return ""
    return gettext("%(time)s ago") % {"time": timesince(when, depth=1)}


def _catalog(section, catalog: dict | None, currency: str) -> dict | None:
    if section.source is None:
        return None
    view = catalog_view(catalog, currency) or {"source": section.source, "show_prices": section.show_prices, "groups": []}
    default_title = (
        pgettext("website", "Our services") if section.source == "service" else pgettext("website", "Our products")
    )
    groups = [{**group, "anchor": f"ws-cat-{index}"} for index, group in enumerate(view["groups"], start=1)]
    named = [group for group in groups if group["name"]]
    # Pills to jump between the categories, when there are two or more with a name.
    return {"title": section.title or default_title, **view, "groups": groups, "pills": named if len(named) > 1 else []}


def _contact(section, today: str | None = None) -> dict | None:
    # Each profile by name (the template writes each one's own icon).
    socials = {
        key: getattr(section.socials, key)
        for key in ("instagram", "facebook", "tiktok", "x")
        if getattr(section.socials, key)
    }
    reach = bool(section.phone or section.whatsapp or section.email or socials)
    if not (reach or section.hours):
        return None
    days = _day_names()
    return {
        "title": section.title or pgettext("website", "Contact"),
        "reach": reach,
        "phone": section.phone,
        "phone_href": "tel:" + _dialable(section.phone) if section.phone else "",
        "whatsapp": section.whatsapp,
        "whatsapp_href": "https://wa.me/" + _dialable(section.whatsapp).lstrip("+") if section.whatsapp else "",
        "email": section.email,
        "socials": socials,
        "hours": [
            {
                "day": days[row.day],
                "times": ", ".join(f"{interval.opens}–{interval.closes}" for interval in row.intervals)
                or pgettext("opening hours", "Closed"),
                "today": row.day == today,
            }
            for row in sorted(section.hours, key=lambda row: DAYS.index(row.day))
        ],
    }


def _dialable(number: str) -> str:
    """``number`` as a link dials it: its digits, and the ``+`` in front if it has one."""
    digits = "".join(char for char in number if char.isdigit())
    return f"+{digits}" if number.startswith("+") else digits


def _location(section) -> dict | None:
    if not section.address_lines and not section.map_url:
        return None
    return {
        "title": section.title or pgettext("website", "Find us"),
        "address_lines": section.address_lines,
        "map_url": section.map_url,
    }
