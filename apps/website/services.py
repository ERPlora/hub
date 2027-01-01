"""Write operations of the website app: one operation = one transaction, with its event in the outbox.

- ``website.site.save`` keeps the draft (template, theme, content); the images it names must be uploads of this hub,
  and their URLs are written here, never taken from the client. Its assistant card sums up the changes against the
  saved draft (``_save_summary``), never the whole site's loose values. Its WhatsApp is kept in E.164, one written
  without its country code read as a number of the business's country (``base.phones``): WhatsApp opens a chat only
  with the whole international number.
- ``website.site.publish`` copies the draft to what visitors see, with the catalog's snapshot, under a new version,
  and puts it online; after the COMMIT the previous version's cached page goes.
- ``website.site.unpublish`` takes it offline (``/`` jumps to the login again); publishing again goes on from the
  next version.
- ``website.image.upload`` keeps an image as every public image of a business is kept (``base.public_images``: jpeg,
  png or webp, 5 MB and 8000 px a side at most, under its content hash, within the plan's space as Files counts it),
  and its row; the same image again is the same file and the same row.
- Google's reviews of the reviews section's place (``apps.website.reviews``) are asked after the COMMIT that names a
  new place (a save) or that publishes (what was kept is dropped first), never inside a transaction; the public home
  asks too when nothing is kept (:func:`refresh_reviews`). A fresh answer is kept in the site's row.

Every write acts on the business's one site and locks its row first, so two editors never interleave a save and a
publication; the first save or publication of a business creates its row, and another one at the same moment waits for
it rather than failing on the duplicate.
"""

import uuid
from contextlib import suppress
from functools import partial
from typing import Any

from django.utils import timezone
from django.utils.translation import pgettext_lazy
from live.context import OperationContext, Scope
from live.errors import InvalidPayload
from live.operations import INTERNAL, on_commit, operation
from live.outbox import record_event

from apps.website import events, reviews
from apps.website.choices import FIELD_LABELS, SECTION_LABELS
from apps.website.models import ACTOR_MAX_LENGTH, Image, Site
from apps.website.queries.editor import IMAGE_NOT_FOUND, as_sent, current_site, draft, image_refs, kept, site_out
from apps.website.queries.public import forget_cached
from apps.website.schemas import (
    Content,
    ImageOut,
    NoIn,
    PublicationOut,
    SaveIn,
    SiteOut,
)
from apps.website.storage import FOLDER, image_url
from base import public_images
from base.operations import business_country, business_currency, hub_id
from base.phones import InvalidPhone, to_e164
from base.public_catalog import read_catalog
from base.schemas.public_images import ImageUploadIn


def _actor(ctx: OperationContext) -> str:
    return str(ctx.actor)[:ACTOR_MAX_LENGTH] if ctx.actor is not None else ""


def _locked_site() -> tuple[Site, bool]:
    """The business's site, locked until the COMMIT, and whether this call created it.

    ``get_or_create`` first: a first write of the business at the same moment as this one makes its INSERT wait for the
    other's COMMIT (the table takes one row), and then reads the other's row instead of failing on the duplicate."""
    _site, created = Site.objects.get_or_create()
    return Site.objects.select_for_update().get(), created


def _with_image_urls(hub: uuid.UUID, content: Content) -> Content:
    """``content`` with each image's URL written from its upload; 422 for an image that is no upload of the business."""
    refs = list(image_refs(content))
    keys = dict(Image.objects.filter(id__in={ref.id for _path, ref in refs}).values_list("id", "key"))
    refused: dict[str, str] = {}
    for path, ref in refs:
        ref.url = image_url(hub, keys[ref.id]) if ref.id in keys else ""
        if not ref.url:
            refused[path] = str(IMAGE_NOT_FOUND)
    if refused:
        raise InvalidPayload(str(IMAGE_NOT_FOUND), fields=refused)
    return content


WHATSAPP_INVALID = pgettext_lazy(
    "website",
    "This is not a valid number of the business's country: check the digits or write it with its country code (+44…).",
)


def _with_whatsapp_read(scope: Scope, content: Content) -> Content:
    """``content`` with its WhatsApp in E.164, read in the business's country; 422 under its field for a number that is
    not one of its country."""
    if content.contact.whatsapp:
        try:
            content.contact.whatsapp = to_e164(content.contact.whatsapp, business_country(scope))
        except InvalidPhone:
            refused = str(WHATSAPP_INVALID)
            raise InvalidPayload(refused, fields={"content.contact.whatsapp": refused}) from None
    return content


SUMMARY = pgettext_lazy("assistant card", "Summary")
DESIGN_CHANGED = pgettext_lazy("assistant card", "Design: %(template)s")
THEME_CHANGED = pgettext_lazy("assistant card", "Theme: %(theme)s")
CUSTOM_COLOURS = pgettext_lazy("assistant card", "Custom colours")
CONTENT_CHANGED = pgettext_lazy("assistant card", "Content: %(sections)s")
SECTION_CHANGED = pgettext_lazy("assistant card", "%(section)s (%(fields)s)")
SECTION_HIDDEN = pgettext_lazy("assistant card", "%(section)s: hidden")
SECTION_SHOWN = pgettext_lazy("assistant card", "%(section)s: shown")
NO_CHANGES = pgettext_lazy("assistant card", "No changes")


def _save_summary(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    before = draft(current_site())
    data = SaveIn.model_validate(arguments)
    # The WhatsApp as the save keeps it, so the same number written otherwise is no change; one it refuses stays as sent.
    with suppress(InvalidPayload):
        _with_whatsapp_read(ctx.scope, data.content)
    sent = data.model_dump(mode="json")
    by_name = {field["name"]: field for field in fields}
    parts = []
    if before["template"] != sent["template"]:
        parts.append(str(DESIGN_CHANGED) % {"template": by_name["template"]["value"]})
    if before["theme"] != sent["theme"]:
        theme = by_name["theme"]["value"]
        values = [theme["palette"]]
        if sent["theme"]["custom"] is not None:
            values.append(str(CUSTOM_COLOURS))
        values.append(theme["mode"])
        parts.append(str(THEME_CHANGED) % {"theme": " · ".join(values)})
    parts.extend(_content_parts(as_sent(Content.model_validate(before["content"])), as_sent(data.content)))
    return [
        {
            "name": "summary",
            "label": str(SUMMARY),
            "kind": "text",
            "value": " · ".join(parts) if parts else str(NO_CHANGES),
        }
    ]


def _content_parts(before: dict, sent: dict) -> list[str]:
    """What the card says of the content: each section hidden or shown again, then those whose content changes, each
    with the data that change in it."""
    parts, changed = [], []
    for name in Content.model_fields:
        previous_section, sent_section = before[name], sent[name]
        if previous_section == sent_section:
            continue
        label = str(SECTION_LABELS[name])
        if "hidden" in sent_section and previous_section.get("hidden") != sent_section["hidden"]:
            message = SECTION_HIDDEN if sent_section["hidden"] else SECTION_SHOWN
            parts.append(str(message) % {"section": label})
        fields = [str(word) for path, word in FIELD_LABELS[name].items() if _at(previous_section, path) != _at(sent_section, path)]
        if fields:
            changed.append(str(SECTION_CHANGED) % {"section": label, "fields": ", ".join(fields)})
    if changed:
        parts.append(str(CONTENT_CHANGED) % {"sections": ", ".join(changed)})
    return parts


def _at(section: dict, path: str) -> Any:
    """The datum of ``section`` at ``path`` («socials.instagram», «address_lines.1»); ``None`` past the end of a list."""
    value: Any = section
    for step in path.split("."):
        if isinstance(value, list):
            value = value[int(step)] if int(step) < len(value) else None
        else:
            value = value[step]
    return value


@operation(
    "website.site.save",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="website.manage",
    input=SaveIn,
    output=SiteOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "change the main title of the website",
                "put opening hours Monday to Friday 9 to 8 on the website",
                "hide the gallery section of the web page",
            ),
            "es": (
                "cambia el título de la portada de la web",
                "pon en la página web el horario de lunes a viernes de 9 a 20",
                "oculta la sección de la galería en la página web",
                "edita el borrador de la página web sin perder nada",
            ),
        },
        "description": "Saves the website's whole draft, which replaces the one kept: read it first with "
        "website.site.get, change only what was asked and send everything back (a section left out goes back to "
        "empty). It holds the template (classic, modern, minimal or bold), the theme (a palette by its id, optionally "
        "with the owner's own primary and accent colours over it in custom, null for the palette's own, and the "
        "page's mode: light, dark or auto) and the content of each section: the top bar's name, the hero's title "
        "and tagline, about us (Markdown text), the catalog's source, the gallery (up to 12 photos already uploaded, "
        "by id, in their order), the Google reviews (the business's Google Maps link or Place ID in place_ref; the "
        "Hub reads the rating and reviews from Google itself), contact (phone, WhatsApp, email, social links and the "
        "opening hours, one row per day with up to three intervals HH:MM-HH:MM), location (address lines and an "
        "https:// map link) and the footer's line; about, catalog, gallery, reviews, contact and location can be "
        "hidden. Visitors see it only once it is published.",
        "risk": "normal",
        "summary": _save_summary,
    },
)
def save_site(ctx: OperationContext, data: SaveIn) -> dict:
    """Saves the website's whole draft (template, theme and every section's content), which replaces the one kept;
    visitors see it only once it is published.

    Read it first with website.site.get and send it all back: a section left out goes back to empty. Images are ids of
    uploads (website.image.upload), whose addresses the server writes.
    """
    site, created = _locked_site()
    content = _with_whatsapp_read(ctx.scope, _with_image_urls(hub_id(ctx.scope), data.content))
    new = {"template": data.template, "theme": data.theme.model_dump(), "content": kept(content)}
    place = reviews_place(new["content"])
    if place is not None and place != reviews_place(site.content or {}):
        on_commit(partial(refresh_reviews, ctx.scope, new["content"]), robust=True)
    if created or draft(site) != new:
        site.template, site.theme, site.content = new["template"], new["theme"], new["content"]
        site.updated_by = _actor(ctx)
        site.save()
        record_event(ctx, events.SITE_UPDATED, {"id": str(site.id)})
    return site_out(ctx, site)


@operation(
    "website.site.publish",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="website.manage",
    input=NoIn,
    output=PublicationOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "publish the website",
                "put the web page online",
                "make my latest changes to the website live",
            ),
            "es": (
                "publica la página web",
                "haz pública la web del negocio",
                "sube a la web los últimos cambios del borrador",
            ),
        },
        "description": "Publishes the website's draft: from now on, whoever opens the business's address sees it, with "
        "the catalog as it is now.",
        "risk": "normal",
    },
)
def publish_site(ctx: OperationContext, data: NoIn) -> dict:
    """Publishes the website's draft as a new version: whoever opens the business's address sees it from now on, with
    a copy of the catalog as it is now.

    Later changes to the draft do not touch what is published until it is published again; website.site.unpublish
    takes it offline.
    """
    site, _created = _locked_site()
    now = draft(site)
    content = _with_image_urls(hub_id(ctx.scope), Content.model_validate(now["content"]))
    previous = site.published_version
    site.published_content = {
        **now,
        "content": kept(content),
        "catalog": read_catalog(ctx, content.catalog),
    }
    site.published_version = previous + 1
    site.published_at = timezone.now()
    site.is_live = True
    site.updated_by = _actor(ctx)
    site.save()
    record_event(ctx, events.SITE_PUBLISHED, {"id": str(site.id), "version": site.published_version})
    on_commit(partial(forget_cached, ctx.scope.key, previous, business_currency(ctx.scope)), robust=True)
    on_commit(partial(refresh_reviews, ctx.scope, site.published_content["content"], again=True), robust=True)
    return _publication(site)


@operation(
    "website.site.unpublish",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="website.manage",
    input=NoIn,
    output=PublicationOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "take the website offline",
                "unpublish the web page for now",
                "hide the website from visitors without losing anything",
            ),
            "es": (
                "pon la página web fuera de línea",
                "desconecta la web un tiempo sin perder el contenido",
                "retira la web publicada pero guarda el borrador",
            ),
        },
        "description": "Takes the website offline: the business's address goes back to the team's sign-in page until "
        "it is published again. Nothing is lost.",
        "risk": "normal",
    },
)
def unpublish_site(ctx: OperationContext, data: NoIn) -> dict:
    """Takes the website offline: the business's address leads to the team's sign-in again, and nothing is lost.

    Publishing again goes on with the next version; a website already offline stays as it is.
    """
    # A hub that never saved its site has nothing online: no row is created for it.
    site = Site.objects.select_for_update().first() or Site()
    if site.is_live:
        site.is_live = False
        site.updated_by = _actor(ctx)
        site.save()
        record_event(ctx, events.SITE_UNPUBLISHED, {"id": str(site.id), "version": site.published_version})
        on_commit(
            partial(forget_cached, ctx.scope.key, site.published_version, business_currency(ctx.scope)), robust=True
        )
    return _publication(site)


# Google's reviews


def reviews_place(content: dict) -> tuple[str, list[str]] | None:
    """The reviews section's place in ``content`` (the owner's input and the address it is searched with), or
    ``None`` when the section is hidden or names none."""
    valid = Content.model_validate(content)
    if valid.reviews.hidden or not valid.reviews.place_ref:
        return None
    return valid.reviews.place_ref, list(valid.location.address_lines)


def refresh_reviews(scope: Scope, content: dict, *, again: bool = False) -> dict | None:
    """Google's reviews of ``content``'s place on ``scope``'s hub: those kept, or asked now when nothing is (``again``:
    what is kept is dropped first). Never inside a transaction: after a COMMIT, or from the public home. A fresh
    answer is kept in the site's row too, so a flushed cache or a later failure still shows it."""
    place = reviews_place(content)
    if place is None:
        return None
    ref, address = place
    if again:
        reviews.forget(scope.key, ref, address)
    asked = reviews.cached(scope.key, ref, address) is None
    payload = reviews.load(scope.key, ref, address)
    if asked and payload is not None:
        Site.objects.update(reviews_snapshot=payload)
    return payload


def _publication(site: Site) -> dict[str, Any]:
    return {"published_version": site.published_version, "published_at": site.published_at, "is_live": site.is_live}


# Images


# Not an assistant tool: it takes the file in base64, up to 5 MB; the editor uploads it.
@operation(
    "website.image.upload",
    kind="command",
    permission="website.manage",
    input=ImageUploadIn,
    output=ImageOut,
    expose_api=True,
    ai=INTERNAL,
)
def upload_image(ctx: OperationContext, data: ImageUploadIn) -> dict:
    """Uploads an image for the website (JPEG, PNG or WebP in base64, up to 5 MB and 8000 pixels a side) and answers
    the id the draft's content names it by.

    The same image again is the same file and the same id; a new one past the plan's storage space is refused with 409.
    """
    hub = hub_id(ctx.scope)
    kept = public_images.keep(ctx, FOLDER, data)
    # The same file, uploaded at the same moment by someone else: theirs is ours. ``get_or_create`` recovers from the
    # duplicate inside a savepoint on the alias the row goes to (the hub's own database), never on ``default``.
    image, _created = Image.objects.get_or_create(
        key=kept.key,
        defaults={
            "sha256": kept.sha256,
            "content_type": data.content_type,
            "width": kept.width,
            "height": kept.height,
            "size": kept.size,
            "filename": data.filename,
        },
    )
    record_event(ctx, events.IMAGE_UPLOADED, {"id": str(image.id)})
    return {
        "id": image.id,
        "url": image_url(hub, image.key),
        "content_type": image.content_type,
        "width": image.width,
        "height": image.height,
        "size": image.size,
    }
