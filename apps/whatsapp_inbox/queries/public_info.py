"""What the business already shows its customers, for the automatic answers (WHATSAPP_INBOX-F43, F44) and nothing else of
it: its published website, its opening hours and its catalog. Every app it comes from is optional: one that is off, or a
website that is not published, leaves its part out."""

import datetime as dt
from dataclasses import dataclass, replace
from typing import Any
from uuid import UUID

from live.context import OperationContext
from live.errors import AppInactive, NotFound
from live.operations import INTERNAL, UnknownOperation, operation

from apps.whatsapp_inbox import clock
from apps.whatsapp_inbox.catalog_messages import heading, priced_name
from apps.whatsapp_inbox.schemas.public_info import PublicInfoIn, PublicInfoOut
from base.allergens import names as allergen_names
from base.business import business_zone
from base.operations import business_currency, business_name, call
from base.public_catalog import SOURCES, price_label, read_catalog
from base.qr import public_url

#: The days ahead whose hours are told: two weeks hold any «this Sunday» or «next Friday».
DAYS_AHEAD = 14
#: The longest catalog the assistant is told, each line whole.
MAX_CATALOG = 20_000
WEEKDAYS = {
    "mon": "Monday", "tue": "Tuesday", "wed": "Wednesday", "thu": "Thursday", "fri": "Friday", "sat": "Saturday",
    "sun": "Sunday",
}
NOT_ALL_ALLERGENS = "(Allergens: only those written down. Of a dish with none written, say that it is not known.)"
GOES_ON = "(The list goes on: what is not here, you do not know.)"


@dataclass(frozen=True)
class _Everything:
    """The whole catalog of one source, with its prices."""

    source: str
    category_ids: tuple[UUID, ...] = ()
    show_prices: bool = True


# Not an assistant tool: what the automatic answers read; the team's assistant reads each app's own.
@operation(
    "whatsapp_inbox.public_info.get",
    kind="query",
    permission="whatsapp_inbox.view",
    input=PublicInfoIn,
    output=PublicInfoOut,
    ai=INTERNAL,
)
def public_info(ctx: OperationContext, data: PublicInfoIn) -> dict:
    site = _published(ctx)
    lines = [f"Name: {business_name(ctx.scope)}", *(_site_lines(site, website_address(ctx)) if site else [])]
    hours = _hours(ctx) or (_site_hours(site) if site else [])
    if hours:
        lines += ["Opening hours:", *hours]
    return {"about": "\n".join(lines), "catalog": _catalog_text(shown_catalog(ctx))}


def shown_catalog(ctx: OperationContext) -> list[dict[str, Any]]:
    """The groups of what the business offers, as its customers see them: those of its published website (none, when it
    hides them or its editor chose to show nothing); without a published one, its offered services and its products on
    sale that it has not taken off the website."""
    site = _published(ctx)
    if site is not None:
        shown = site.catalog.source and not site.catalog.hidden
        return call(ctx, "website.public.catalog", {}).model_dump()["groups"] if shown else []
    currency = business_currency(ctx.scope)
    groups = [group for source in SOURCES for group in read_catalog(ctx, _Everything(source))["groups"]]
    return [
        {**group, "items": [{**item, "price_label": price_label(item, currency)} for item in group["items"]]}
        for group in groups
    ]


def website_address(ctx: OperationContext) -> str:
    """Where the business's published website is; ``""`` without one."""
    return public_url(ctx.scope.key) if _published(ctx) else ""


def _published(ctx: OperationContext) -> Any | None:
    """The content of the business's website as its visitors see it; ``None`` while they see none."""
    found = _asked(ctx, "website.public.site", {})
    return found and found.content


def _asked(ctx: OperationContext, name: str, data: dict) -> Any | None:
    try:
        return call(ctx, name, data)
    except (UnknownOperation, AppInactive, NotFound):
        return None


def _site_lines(site: Any, address: str) -> list[str]:
    contact, location = site.contact, site.location
    told = {
        "In a line": site.hero.tagline,
        "About": site.about.text,
        "Address": ", ".join(location.address_lines),
        "Map": location.map_url,
        "Phone": contact.phone,
        "Email": contact.email,
        **{name.capitalize(): link for name, link in contact.socials},
        "Website": address,
    }
    return [f"{label}: {text}" for label, text in told.items() if text]


def _site_hours(site: Any) -> list[str]:
    return [f"- {WEEKDAYS[row.day]}: {_spans((each.opens, each.closes) for each in row.intervals)}" for row in site.contact.hours]


def _hours(ctx: OperationContext) -> list[str]:
    """The next days of Schedule, with their holidays and changes; none while nobody confirmed its week, whose hours are
    then only the ones it came with."""
    reader = replace(ctx, permissions=ctx.permissions | {"schedule.view"})
    week = _asked(reader, "schedule.week.get", {})
    if week is None or not week.confirmed:
        return []
    today = clock.now().astimezone(business_zone()).date()
    until = today + dt.timedelta(days=DAYS_AHEAD - 1)
    days = call(reader, "schedule.hours.for_range", {"date_from": today, "date_to": until}).days
    return [
        f"- {day.date:%Y-%m-%d} {day.date:%A}: "
        f"{_spans((f'{each.open_time:%H:%M}', f'{each.close_time:%H:%M}') for each in day.intervals)}"
        for day in days
        if day.source != "none"
    ]


def _spans(intervals: Any) -> str:
    """«13:00–16:00, 20:00–23:30»; an interval that closes as it opens is the whole day."""
    return ", ".join("24 hours" if opens == closes else f"{opens}–{closes}" for opens, closes in intervals) or "closed"


def _catalog_text(groups: list[dict]) -> str:
    """The catalog as the assistant reads it, by category, up to ``MAX_CATALOG`` characters."""
    if not groups:
        return ""
    lines = [NOT_ALL_ALLERGENS] if any(item["minutes"] is None for group in groups for item in group["items"]) else []
    for group in groups:
        lines += [f"[{heading(group)}]", *map(_item_line, group["items"])]
    room = MAX_CATALOG
    for told, line in enumerate(lines):
        room -= len(line) + 1
        if room < 0:
            return "\n".join([*lines[:told], GOES_ON])
    return "\n".join(lines)


def _item_line(item: dict) -> str:
    allergens = allergen_names(item.get("allergens", []))
    more = [
        f"{item['minutes']} min" if item["minutes"] else "",
        " ".join((item.get("description") or "").split()).rstrip("."),
        f"Allergens: {allergens}" if allergens else "",
    ]
    return ". ".join([f"- {priced_name(item)}", *(part for part in more if part)])
