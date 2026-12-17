"""The website's look: each template's letters, which its own page paints, and the look of the published site that the
business's other public pages wear (``website.public.look``): its template, colour mode, palette in light and dark,
letters, name, logo, footer line and the links of its bar."""

import base64
import io

import pytest
from PIL import Image as PILImage
from live.errors import NotFound

from apps.website import app_pages
from apps.website.look import COLOUR_ROLES, CONDENSED, LETTERS, SANS, SERIF_DISPLAY, SERIF_TEXT
from apps.website.palettes import resolve
from apps.website.schemas import TEMPLATES
from apps.website.tests.conftest import HUB_DB, NAMELESS, A, ctx_for, full_content, with_language
from apps.website.tests.test_render import render, style_of
from apps.website.tests.test_services import run, save
from base.models import Hub



def png() -> str:
    buffer = io.BytesIO()
    PILImage.new("RGB", (4, 3), (9, 9, 9)).save(buffer, format="PNG")
    return base64.b64encode(buffer.getvalue()).decode()


#: A logo to upload, as the editor sends one.
PNG = png()


def visitor():
    """Nobody signed in: the door reads the look for a page a customer opens."""
    return ctx_for(None)


def linked(monkeypatch, *paths: str) -> None:
    """The business's pages that answer: those of ``paths`` (``menu``, ``book``, ``chat``), on the hub's address."""
    monkeypatch.setattr(
        app_pages,
        "address",
        lambda page, scope, hub_address="": f"/p/{scope.key}/{page.path}" if page.path in paths else "",
    )


# The letters


@pytest.mark.parametrize(
    ("template", "headings", "text"),
    [("classic", SERIF_DISPLAY, SANS), ("modern", SANS, SANS), ("minimal", SANS, SERIF_TEXT), ("bold", CONDENSED, SANS)],
)
def test_each_template_has_the_letters_of_its_headings_and_of_its_text(template, headings, text):
    assert (LETTERS[template]["display"], LETTERS[template]["text"]) == (headings, text)


def test_every_template_has_its_letters():
    assert set(LETTERS) == set(TEMPLATES)


def test_the_letters_are_system_families_written_without_quotes():
    # The page's <style> is escaped as any text of a template: a quote would reach the browser as an entity.
    assert SERIF_DISPLAY.startswith("Iowan Old Style, Palatino Linotype, Palatino,") and SERIF_DISPLAY.endswith(", serif")
    assert SERIF_TEXT.startswith("Charter, Bitstream Charter,") and SERIF_TEXT.endswith(", serif")
    assert SANS.startswith("Avenir Next, Avenir,") and SANS.endswith(", sans-serif")
    assert CONDENSED.startswith("Avenir Next Condensed,") and CONDENSED.endswith(", sans-serif")
    assert not any(quote in stack for stack in (SERIF_DISPLAY, SERIF_TEXT, SANS, CONDENSED) for quote in "'\"")


@pytest.mark.usefixtures("website_manifest")
@pytest.mark.parametrize("template", TEMPLATES)
def test_the_page_paints_the_letters_of_its_template(template):
    style = style_of(render(template=template))
    assert f":root{{--ws-display-font:{LETTERS[template]['display']};--ws-text-font:{LETTERS[template]['text']};}}" in style


# The look of the published site


@HUB_DB
def test_there_is_no_look_until_the_site_is_published_nor_after_it_goes_offline():
    save()
    with pytest.raises(NotFound) as missing:
        run("website.public.look", ctx=visitor())
    assert missing.value.code == "website.not_published"
    run("website.site.publish")
    assert run("website.public.look", ctx=visitor()).template == "classic"
    run("website.site.unpublish")
    with pytest.raises(NotFound):
        run("website.public.look", ctx=visitor())


@HUB_DB
def test_the_look_is_the_published_template_mode_palette_and_letters_never_the_draft_s():
    save(template="minimal", theme={"palette": "forest", "mode": "dark"})
    run("website.site.publish")
    save(template="bold", theme={"palette": "rose", "mode": "light"})
    out = run("website.public.look", ctx=visitor())
    colours = resolve("forest", None)
    assert (out.template, out.mode) == ("minimal", "dark")
    assert out.light.model_dump() == {role: colours["light"][role] for role in COLOUR_ROLES}
    assert out.dark.model_dump() == {role: colours["dark"][role] for role in COLOUR_ROLES}
    assert out.letters.model_dump() == LETTERS["minimal"]


@HUB_DB
def test_the_owner_s_own_colours_are_those_of_the_look():
    tweak = {"primary": "#ffeb3b", "accent": "#0d47a1"}
    save(theme={"palette": "ocean", "custom": tweak, "mode": "auto"})
    run("website.site.publish")
    out = run("website.public.look", ctx=visitor())
    colours = resolve("ocean", tweak)
    assert out.mode == "auto"
    assert out.light.model_dump() == {role: colours["light"][role] for role in COLOUR_ROLES}
    assert out.dark.primary == colours["dark"]["primary"]


@HUB_DB
def test_the_look_has_the_bar_s_name_and_logo_and_the_footer_s_line(hub_files):
    logo = run("website.image.upload", {"filename": "logo.png", "content_type": "image/png", "data_base64": PNG})
    save(full_content(topbar={"logo": {"id": str(logo.id)}}))
    run("website.site.publish")
    out = run("website.public.look", ctx=visitor())
    assert (out.name, out.logo_url, out.footer_text) == ("Pepe's Bistro", logo.url, "Pepe Bistro S.L.")
    assert logo.url.startswith("/p/media/")


@HUB_DB
def test_a_bar_that_names_nobody_goes_by_the_business_s_name_without_a_logo():
    Hub.objects.filter(slug=A.key).update(name="Salón Aurora")
    save(full_content(**NAMELESS, footer={"text": ""}))
    run("website.site.publish")
    out = run("website.public.look", ctx=visitor())
    assert (out.name, out.logo_url, out.footer_text) == ("Salón Aurora", "", "")


@HUB_DB
def test_a_business_without_a_name_goes_by_its_address():
    # A demo has no business on erplora.com, hence no name: as its website, it goes by the slug of its address.
    save(full_content(**NAMELESS))
    run("website.site.publish")
    assert run("website.public.look", ctx=visitor()).name == A.key


#: The sections ``full_content`` shows, as the bar and the footer of a page of the business's other ones link to them.
SECTIONS = [
    {"href": "/#about", "label": "About us"},
    {"href": "/#catalog", "label": "Our services"},
    {"href": "/#contact", "label": "Contact"},
    {"href": "/#location", "label": "Find us"},
]


@HUB_DB
def test_the_bar_and_the_footer_link_as_the_site_s_own_in_the_visitor_s_language(monkeypatch):
    # The site's bar: «Our menus», «Book», «Chat», then its sections; its footer: «Our menus», «Chat» and its sections,
    # never «Book». «Chat» leads to the chat's page: only the website itself opens it in a window.
    save()
    run("website.site.publish")
    linked(monkeypatch, "menu", "book", "chat")
    out = run("website.public.look", ctx=visitor())
    menus, book = {"href": f"/p/{A.key}/menu", "label": "Our menus"}, {"href": f"/p/{A.key}/book", "label": "Book"}
    chat = {"href": f"/p/{A.key}/chat", "label": "Chat"}
    assert [link.model_dump() for link in out.bar_links] == [menus, book, chat, *SECTIONS]
    assert [link.model_dump() for link in out.footer_links] == [menus, chat, *SECTIONS]
    assert out.login.model_dump() == {"href": "/auth/login", "label": "Log in"}
    spanish = run("website.public.look", ctx=with_language(visitor(), "es"))
    assert [link.label for link in spanish.bar_links] == ["Nuestros menús", "Reservar", "Chat", "Sobre nosotros", "Nuestros servicios", "Contacto", "Dónde estamos"]
    assert spanish.login.label == "Entrar"


@HUB_DB
def test_a_hidden_section_has_no_link(monkeypatch):
    save(full_content(about={"hidden": True}, catalog={"hidden": True}, location={"hidden": True}))
    run("website.site.publish")
    linked(monkeypatch)
    out = run("website.public.look", ctx=visitor())
    assert [link.href for link in out.bar_links] == [link.href for link in out.footer_links] == ["/#contact"]


@HUB_DB
def test_a_page_that_does_not_answer_has_no_link(monkeypatch):
    hidden = {"hidden": True}
    save(full_content(about=hidden, catalog=hidden, contact=hidden, location=hidden))
    run("website.site.publish")
    linked(monkeypatch, "menu")
    assert [link.href for link in run("website.public.look", ctx=visitor()).bar_links] == [f"/p/{A.key}/menu"]
    linked(monkeypatch)
    out = run("website.public.look", ctx=visitor())
    assert (out.bar_links, out.footer_links) == ([], [])
