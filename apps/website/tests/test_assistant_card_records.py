"""The card of a save of the website (hub#679) says each image it keeps — the logo, the cover, the photo of «About us»,
each photo of the gallery — by the name of its file, as it was uploaded, and each category of the catalog by its name,
read as whoever asks, never by its id; one this person may not read or that is not there is left out. Each value of a
closed list of the theme or the content (the palette, the page's background, what the catalog shows, the days of the
opening hours) is said by the word the editor shows (``test_choices``), never by its code. The detailed fields keep that
contract underneath hub#693's visible summary of what changed (design, theme, sections and content), tested here in both
languages.
"""

import gettext
import json
from pathlib import Path

import pytest
from django.conf import settings
from django.utils import translation
from django.utils.text import capfirst
from live.operations import get, registry

from apps.website.models import Image, Site
from apps.website.schemas import PALETTE_IDS
from apps.website.tests.conftest import HUB_DB, B, ctx_for, full_content
from apps.website.tests.test_choices import editor_words
from apps.website.tests.conftest import products_catalog, services_catalog, source_off  # noqa: F401 (fixtures)
from apps.website.tests.test_services import png_bytes, save as save_draft, upload
from base import assistant
from base.tests.test_assistant import technical_names
from base.tenancy.context import use_hub
from base.tests.test_assistant_card_values_references import AN_ID

pytestmark = HUB_DB

SAVE = "website.site.save"
A_MISSING_ID = "0192f0b2-3333-7000-8000-000000000003"


def a_save(content: dict | None = None, palette: str = "ocean", mode: str = "auto") -> dict:
    """What the assistant sends to save the site: the whole of it, as website.site.get answers it."""
    return {
        "template": "classic",
        "theme": {"palette": palette, "custom": None, "mode": mode},
        "content": full_content() if content is None else content,
    }


def said(arguments: dict, language: str = "en", ctx=None) -> dict:
    """Each datum of the card of the save, in words."""
    card = assistant.cards._card_details(get(SAVE), arguments, language, ctx or ctx_for())
    return {field["name"]: field["value"] for field in card["fields"]}


def summary(arguments: dict, language: str = "en") -> dict:
    card = assistant.cards.card(get(SAVE), arguments, language, ctx_for())
    return {field["name"]: field["value"] for field in card["fields"]}


def an_image(filename: str, shade: int = 0, ctx=None) -> dict:
    """An upload of its own (``shade`` makes its bytes, so its record, another one), as the content keeps it."""
    image = upload(png_bytes(colour=(shade, 30, 30)), filename=filename, ctx=ctx)
    return {"id": str(image.id), "url": image.url}


# ── An image by the name of its file ──────────────────────────────────────────────────────────────────────────────────


def test_each_image_of_the_site_is_said_by_the_name_of_its_file(hub_files):
    """The case the issue names, «website.site.save:content.topbar.logo.id»: «logo-pepe.png», never its id."""
    logo, cover, photo = an_image("logo-pepe.png", 1), an_image("portada.jpg", 2), an_image("cocina.webp", 3)
    first, second = an_image("sala.png", 4), an_image("terraza.png", 5)
    content = full_content(
        topbar={"logo": logo}, hero={"cover": cover}, about={"image": photo}, gallery={"images": [first, second]}
    )
    shown = said(a_save(content))["content"]
    assert shown["topbar"]["logo"]["id"] == "logo-pepe.png"
    assert shown["hero"]["cover"]["id"] == "portada.jpg"
    assert shown["about"]["image"]["id"] == "cocina.webp"
    assert [image["id"] for image in shown["gallery"]["images"]] == ["sala.png", "terraza.png"]
    assert not AN_ID.search(json.dumps(shown))


def test_the_same_image_uploaded_again_keeps_the_name_it_was_first_uploaded_with(hub_files):
    """The same bytes are the same upload (website.image.upload keeps one file): its first name stays."""
    logo = an_image("logo.png", 1)
    again = an_image("otro-nombre.png", 1)
    assert again["id"] == logo["id"]
    assert said(a_save(full_content(topbar={"logo": again})))["content"]["topbar"]["logo"]["id"] == "logo.png"


def test_an_image_uploaded_before_its_name_was_kept_is_said_by_its_format_and_size(hub_files):
    """An upload of before hub#679 has no name of its file: the card says what it is, «PNG 4 × 3», not its id."""
    logo = an_image("logo.png", 1)
    Image.objects.filter(pk=logo["id"]).update(filename="")
    assert said(a_save(full_content(topbar={"logo": logo})))["content"]["topbar"]["logo"]["id"] == "PNG 4 × 3"


def test_an_image_of_another_business_or_not_there_is_left_out(hub_files, hub_b):
    """Read as whoever asks, in their business: an upload of B, or an id nobody uploaded, is no name for a card of A."""
    with use_hub(hub_b):
        theirs = an_image("suyo.png", 1, ctx=ctx_for(scope=B))
    content = full_content(topbar={"logo": theirs}, hero={"cover": {"id": A_MISSING_ID, "url": ""}})
    shown = said(a_save(content))["content"]
    assert "id" not in shown["topbar"]["logo"]
    assert "id" not in shown["hero"]["cover"]
    assert not AN_ID.search(json.dumps(shown))


def test_an_image_is_left_out_for_whoever_may_not_read_the_website(hub_files):
    logo = an_image("logo.png", 1)
    nobody = ctx_for(permissions=frozenset())
    assert "id" not in said(a_save(full_content(topbar={"logo": logo})), ctx=nobody)["content"]["topbar"]["logo"]


# ── A category of the catalog by its name ─────────────────────────────────────────────────────────────────────────────


def test_each_category_of_a_catalog_of_services_is_said_by_its_name(services_catalog):
    chosen = [str(services_catalog["nails"].id), str(services_catalog["hair"].id)]
    content = full_content(catalog={"source": "service", "category_ids": chosen})
    assert said(a_save(content))["content"]["catalog"]["category_ids"] == ["Nails", "Hair"]


def test_each_category_of_a_catalog_of_products_is_said_by_its_name(products_catalog):
    chosen = [str(products_catalog["food"].id), str(products_catalog["drinks"].id)]
    content = full_content(catalog={"source": "inventory", "category_ids": chosen})
    assert said(a_save(content))["content"]["catalog"]["category_ids"] == ["Food", "Drinks"]


def test_a_category_not_there_says_no_name_and_no_id(services_catalog):
    chosen = [str(services_catalog["hair"].id), A_MISSING_ID]
    content = full_content(catalog={"source": "service", "category_ids": chosen})
    assert said(a_save(content))["content"]["catalog"]["category_ids"] == ["Hair", None]


def test_a_category_of_an_app_that_is_off_in_the_business_is_left_out(monkeypatch, services_catalog):
    """The website's own guard of its catalog: an app off is read for nothing (``read_catalog``)."""
    source_off(monkeypatch, "service")
    content = full_content(catalog={"source": "service", "category_ids": [str(services_catalog["hair"].id)]})
    assert said(a_save(content))["content"]["catalog"]["category_ids"] == [None]


# ── A closed list by the word of the editor ───────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("language", ["en", "es"])
@pytest.mark.parametrize("palette", PALETTE_IDS)
def test_the_palette_is_said_by_the_word_the_editor_shows(language, palette):
    """«website.site.save:theme.palette»: «Océano», never «ocean»."""
    assert said(a_save(palette=palette), language)["theme"]["palette"] == editor_words(language)["palette"][palette]


@pytest.mark.parametrize("language", ["en", "es"])
@pytest.mark.parametrize("mode", ["light", "dark", "auto"])
def test_the_background_of_the_page_is_said_by_the_word_the_editor_shows(language, mode):
    assert said(a_save(mode=mode), language)["theme"]["mode"] == editor_words(language)["mode"][mode]


@pytest.mark.parametrize("language", ["en", "es"])
@pytest.mark.parametrize("source", ["inventory", "service"])
def test_what_the_catalog_shows_is_said_by_the_word_the_editor_shows(language, source):
    content = full_content(catalog={"source": source})
    shown = said(a_save(content), language)["content"]["catalog"]["source"]
    assert shown == editor_words(language)["source"][source]


@pytest.mark.parametrize("language", ["en", "es"])
def test_each_day_of_the_opening_hours_is_said_by_the_word_the_editor_shows(language):
    days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
    content = full_content(contact={"hours": [{"day": day, "intervals": []} for day in days]})
    shown = said(a_save(content), language)["content"]["contact"]["hours"]
    assert [row["day"] for row in shown] == [editor_words(language)["day"][day] for day in days]


# ── Every datum of a write by a name of its own ───────────────────────────────────────────────────────────────────────


def website_writes():
    return [op for op in registry.values() if op.app_label == "website" and op.kind == "command" and assistant.tools.is_tool(op)]


def test_no_datum_of_a_write_of_the_website_reaches_a_spanish_card_by_its_technical_name():
    """The three data of the save, by the website's own words (its catalog: «plantilla», «tema», «contenido»); publish
    and unpublish send none."""
    assert [op.name for op in website_writes()] == [SAVE, "website.site.publish", "website.site.unpublish"]
    assert technical_names(website_writes()) == {}
    card = assistant.cards._card_details(get(SAVE), a_save(), "es", ctx_for())
    assert [field["label"] for field in card["fields"]] == ["Plantilla", "Tema", "Contenido"]


def test_each_datum_of_the_save_is_titled_by_the_website_s_own_catalog_not_another_app_s():
    """The predicate ``technical_names()`` cannot see (hub#927's review): «template» is translated by base and the
    WhatsApp inbox too, so a title the website forgot would still reach a Spanish card. Each one is in its own."""
    own = gettext.translation("django", localedir=Path(settings.BASE_DIR) / "apps/website/locale", languages=["es"])
    card = assistant.cards._card_details(get(SAVE), a_save(), "es", ctx_for())
    for field in card["fields"]:
        with translation.override("en"):
            msgid = str(Site._meta.get_field(field["name"]).verbose_name)
        assert own.gettext(msgid) != msgid, field["name"]
        assert field["label"] == capfirst(own.gettext(msgid)), field["name"]


# ── The whole draft, said as the changes the person can judge (hub#693) ─────────────────────────────────────────────


@pytest.mark.parametrize(
    ("language", "expected"),
    [
        ("en", "Design: Modern · Theme: Forest · Custom colours · Dark · Gallery: hidden"),
        ("es", "Diseño: Moderna · Tema: Bosque · Colores propios · Oscuro · Galería: se oculta"),
    ],
)
def test_the_save_card_names_the_design_theme_and_section_it_hides(language, expected):
    save_draft()
    arguments = a_save(full_content(gallery={"hidden": True}), palette="forest", mode="dark")
    arguments["template"] = "modern"
    arguments["theme"]["custom"] = {"primary": "#112233", "accent": "#445566"}

    assert summary(arguments, language) == {"summary": expected}


@pytest.mark.parametrize(("language", "expected"), [("en", "Gallery: shown"), ("es", "Galería: se muestra")])
def test_the_save_card_names_the_section_it_shows_again(language, expected):
    save_draft(full_content(gallery={"hidden": True}))

    assert summary(a_save(), language) == {"summary": expected}


@pytest.mark.parametrize(
    ("language", "expected"),
    [("en", "Content: Header (Title), Contact (Phone)"), ("es", "Contenido: Cabecera (Título), Contacto (Teléfono)")],
)
def test_the_save_card_names_changed_sections_without_dumping_their_values(language, expected):
    save_draft()
    content = full_content(
        hero={"title": "A new title"},
        contact={"phone": "+34 911 111 111"},
    )

    assert summary(a_save(content), language) == {"summary": expected}


@pytest.mark.parametrize(("language", "expected"), [("en", "No changes"), ("es", "Sin cambios")])
def test_the_save_card_says_when_the_draft_did_not_change(language, expected):
    save_draft()

    assert summary(a_save(), language) == {"summary": expected}


def test_the_save_card_reads_the_whatsapp_as_the_save_keeps_it():
    """The same number written another way is no change; one the save refuses is a change, said, not an error."""
    save_draft(full_content(contact={"whatsapp": "+34600123456"}))
    assert summary(a_save(full_content(contact={"whatsapp": "600 123 456"}))) == {"summary": "No changes"}
    assert summary(a_save(full_content(contact={"whatsapp": "600111"}))) == {"summary": "Content: Contact (WhatsApp)"}


def test_the_save_card_of_the_site_sent_back_as_read_says_nothing_changed(hub_files):
    """The read names each image by its file and the assistant sends those names back: they are no change."""
    photo = an_image("terraza.png", 1)
    save_draft(full_content(gallery={"images": [photo]}))
    read = assistant_read()
    assert read["content"]["gallery"]["images"][0]["name"] == "terraza.png"  # positive control: the names were read
    assert summary(a_save(read["content"])) == {"summary": "No changes"}
    moved = full_content(hero={"cover": photo}, gallery={"images": []})
    assert summary(a_save(moved)) == {"summary": "Content: Header (Cover photo), Gallery (Gallery photos)"}


@pytest.mark.parametrize(
    ("language", "expected"),
    [
        ("en", "Content: Google reviews (Google Maps link or Place ID)"),
        ("es", "Contenido: Reseñas de Google (Enlace de Google Maps o Place ID)"),
    ],
)
def test_an_image_sent_by_its_id_alone_is_no_change(hub_files, language, expected):
    """The assistant sends each image by its id, without the address the save writes for it: with a cover and photos in
    the gallery, putting the Google reviews on the site said «Content: Header, Gallery, Google reviews»."""
    cover, photo = an_image("portada.jpg", 1), an_image("terraza.png", 2)
    save_draft(full_content(hero={"cover": cover}, gallery={"images": [photo]}))
    by_id = {"hero": {"cover": {"id": cover["id"]}}, "gallery": {"images": [{"id": photo["id"]}]}}
    content = full_content(**by_id, reviews={"place_ref": "https://maps.app.goo.gl/abc"})
    assert summary(a_save(content), language) == {"summary": expected}
    assert summary(a_save(full_content(**by_id))) == {"summary": "No changes"}


def test_another_image_in_its_place_is_still_a_change(hub_files):
    cover, other = an_image("portada.jpg", 1), an_image("otra.jpg", 2)
    save_draft(full_content(hero={"cover": cover}))
    assert summary(a_save(full_content(hero={"cover": {"id": other["id"]}}))) == {"summary": "Content: Header (Cover photo)"}


@pytest.mark.parametrize(
    ("changed", "expected"),
    [
        ({"tagline": "Cocina de mercado"}, "Contenido: Cabecera (Lema)"),
        ({"title": "Cocina de mercado"}, "Contenido: Cabecera (Título)"),
    ],
    ids=["tagline", "title"],
)
def test_the_save_card_says_which_datum_of_a_section_changes(changed, expected):
    """Asked for a tagline, the assistant put it as the title, which takes the place of the name in the header, and the
    card only said «Contenido: Cabecera»: it says which datum changes, by the editor's word for it."""
    save_draft()
    assert summary(a_save(full_content(hero=changed)), "es") == {"summary": expected}


@pytest.mark.parametrize(
    ("language", "expected"),
    [
        ("en", "Content: Header (Title, Tagline), Contact (Phone, Opening hours)"),
        ("es", "Contenido: Cabecera (Título, Lema), Contacto (Teléfono, Horario)"),
    ],
)
def test_the_save_card_says_each_datum_that_changes_in_each_section_in_the_editor_s_order(language, expected):
    save_draft()
    contact = {"phone": "+34 911 111 111", "hours": []}
    content = full_content(hero={"tagline": "Cocina de mercado", "title": "Casa Pepe"}, contact=contact)
    assert summary(a_save(content), language) == {"summary": expected}


def test_a_datum_inside_another_is_said_by_its_own_word():
    save_draft()
    socials = {"instagram": "https://instagram.com/pepe", "facebook": "https://facebook.com/pepe", "tiktok": "", "x": ""}
    assert summary(a_save(full_content(contact={"socials": socials}))) == {"summary": "Content: Contact (Facebook)"}


@pytest.mark.parametrize(
    ("lines", "expected"),
    [
        (["Gran Vía 1", "28014 Madrid"], "Content: Location (Address line 2)"),
        (["Gran Vía 1", "28013 Madrid", "Bajo B"], "Content: Location (Address line 3)"),
        (["Gran Vía 1"], "Content: Location (Address line 2)"),
    ],
    ids=["changed", "added", "taken_off"],
)
def test_each_line_of_the_address_is_said_apart_as_the_editor_asks_it(lines, expected):
    save_draft()
    assert summary(a_save(full_content(location={"address_lines": lines}))) == {"summary": expected}


def assistant_read() -> dict:
    """What website.site.get answers the assistant, as JSON."""
    return get("website.site.get")(ctx_for(), get("website.site.get").input()).model_dump(mode="json")
