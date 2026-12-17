"""The website's look beyond its Bootstrap classes: each template's letters, and what a public page of another app of
the business takes from the published site to look like it (``website.public.look``).

The letters have one source, this module: the website's own page writes those of its template as two CSS variables,
``--ws-display-font`` (the headings) and ``--ws-text-font`` (the text), which ``frontend/public/site.css`` reads, and
the look hands the same families to the other public pages. They are system stacks (the CSP loads nothing from a CDN),
chosen to look right on macOS, iOS, Windows and Android, and written without quotes: the page's <style> is escaped as
any text of a template, and a quote would reach the browser as an entity.
"""

from typing import Literal

from ninja import Schema
from pydantic import Field

SERIF_DISPLAY = "Iowan Old Style, Palatino Linotype, Palatino, Book Antiqua, URW Palladio L, Noto Serif, Georgia, serif"
SERIF_TEXT = "Charter, Bitstream Charter, Sitka Text, Cambria, Noto Serif, Georgia, serif"
SANS = "Avenir Next, Avenir, Segoe UI Variable Text, Segoe UI, Roboto, Helvetica Neue, Arial, system-ui, sans-serif"
CONDENSED = (
    "Avenir Next Condensed, Bahnschrift SemiCondensed, Roboto Condensed, sans-serif-condensed, Arial Narrow, "
    "Helvetica Neue, Arial, sans-serif"
)

#: Each template's letters: classic sets serif headings over a sans text, minimal a sans heading over a reading serif,
#: bold condensed capitals, modern one sans.
LETTERS = {
    "classic": {"display": SERIF_DISPLAY, "text": SANS},
    "modern": {"display": SANS, "text": SANS},
    "minimal": {"display": SANS, "text": SERIF_TEXT},
    "bold": {"display": CONDENSED, "text": SANS},
}

#: The colours of a mode that a public page paints with (``palettes.resolve`` derives them all).
COLOUR_ROLES = ("primary", "on_primary", "accent", "on_accent", "bg", "surface", "text", "muted", "border", "link")


def letters_css(template: str) -> str:
    """The letters of ``template`` as the two variables the website's stylesheet reads."""
    letters = LETTERS[template]
    return f":root{{--ws-display-font:{letters['display']};--ws-text-font:{letters['text']};}}"


class LookColours(Schema):
    """One colour mode of the site, each a ``#rrggbb``: the main colour and the text on it, the second colour and the
    text on it, the page, the bands and cards, the text, the quiet text, the lines and the links."""

    primary: str
    on_primary: str
    accent: str
    on_accent: str
    bg: str
    surface: str
    text: str
    muted: str
    border: str
    link: str


class LookLetters(Schema):
    display: str = Field(description="The font families of the headings, as CSS writes them.")
    text: str = Field(description="The font families of the text, as CSS writes them.")


class LookLink(Schema):
    href: str
    label: str = Field(description="What the link says, in the visitor's language.")


class LookOut(Schema):
    template: str = Field(description="The site's template: classic, modern, minimal or bold.")
    mode: Literal["light", "dark", "auto"] = Field(description="auto: the visitor's device decides.")
    light: LookColours
    dark: LookColours
    letters: LookLetters
    name: str = Field(description="The name the site's bar shows.")
    logo_url: str = Field(description="The logo the site's bar shows; empty: none.")
    footer_text: str = Field(description="The short line of the site's footer; empty: none.")
    bar_links: list[LookLink] = Field(
        description="The links of the site's bar, in its order: «Our menus», «Book», «Chat», its sections."
    )
    footer_links: list[LookLink] = Field(
        description="The links of the site's footer, in its order: «Our menus», «Chat», its sections."
    )
    login: LookLink = Field(description="«Log in», to the team's sign-in.")
