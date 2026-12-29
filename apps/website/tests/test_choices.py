"""The labels of the closed lists the website keeps inside its JSON (hub#679): the palette and the background of the
theme, what the catalog shows and the days of the opening hours. No field of the models holds them, so the app declares
them (``LiveAppConfig.choices``) and the assistant's card says each value by them: the word the editor shows, in English
and in Spanish, never the code it sends.
"""

import json
from pathlib import Path
from typing import get_args

import pytest
from django.apps import apps
from django.conf import settings
from django.utils import translation

from pydantic import BaseModel

from apps.website.choices import CHOICES, DAY_LABELS, FIELD_LABELS, REVIEWS_STATES, SECTION_LABELS
from apps.website.schemas import CATALOG_SOURCES, DAYS, MODES, PALETTE_IDS, Content, LocationSection, ReviewsState

#: The editor's own words, by language.
EDITOR = {
    language: json.loads((Path(settings.BASE_DIR) / f"apps/website/frontend/locale/{language}.json").read_text())[
        "website"
    ]
    for language in ("en", "es")
}


def editor_words(language: str) -> dict[str, dict[str, str]]:
    """What the editor calls each value of each closed list, in ``language``."""
    words = EDITOR[language]
    return {
        "palette": {palette: words["palette"][palette] for palette in PALETTE_IDS},
        "mode": {mode: words["colours"][mode] for mode in MODES},
        "source": {"inventory": words["fields"]["sourceInventory"], "service": words["fields"]["sourceService"]},
        "day": dict(words["hours"]["days"]),
    }


def test_each_closed_list_of_the_site_is_declared_with_every_value_its_schema_takes():
    """A value the schema takes and the app does not label would reach the card as its code."""
    assert {name: [value for value, _ in labels] for name, labels in CHOICES.items()} == {
        "palette": list(PALETTE_IDS),
        "mode": list(MODES),
        "source": list(CATALOG_SOURCES),
        "day": list(DAYS),
        "state": list(get_args(ReviewsState)),
    }


def test_the_app_declares_them_for_the_assistant():
    assert apps.get_app_config("website").choices == CHOICES


@pytest.mark.parametrize("language", ["en", "es"])
def test_each_value_is_said_with_the_word_the_editor_shows(language):
    """But the state of the Google reviews, which the editor tells in a whole sentence with the rating in it: the
    assistant reads it in a few words of its own (test_assistant_screen_names)."""
    with translation.override(language):
        said = {name: {value: str(label) for value, label in labels} for name, labels in CHOICES.items() if labels is not REVIEWS_STATES}
    assert said == editor_words(language)


@pytest.mark.parametrize("language", ["en", "es"])
def test_each_section_is_said_with_the_word_the_editor_shows(language):
    with translation.override(language):
        said = {name: str(label) for name, label in SECTION_LABELS.items()}
    assert said == {name: EDITOR[language]["sections"][name] for name in SECTION_LABELS}


def test_the_public_page_says_the_days_with_the_same_labels():
    """One list of the days for the page and for the card."""
    from apps.website.render import _day_names

    with translation.override("es"):
        assert _day_names() == {day: str(label) for day, label in DAY_LABELS}


def editor_fields(language: str) -> dict[str, dict[str, str]]:
    """What the editor calls each datum of each section, in ``language``: its label beside the input."""
    words = EDITOR[language]
    field, heading = words["fields"], words["fields"]["heading"]
    lines = LocationSection.model_fields["address_lines"].metadata[0].max_length
    return {
        "topbar": {"name": field["name"], "logo": field["logo"]},
        "hero": {"title": field["title"], "tagline": field["tagline"], "cover": field["cover"]},
        "about": {"title": heading, "text": field["text"], "image": field["image"]},
        "catalog": {
            "title": heading, "source": field["source"], "category_ids": field["categories"], "show_prices": field["showPrices"]
        },
        "gallery": {"title": heading, "images": words["gallery"]["label"]},
        "reviews": {"title": heading, "place_ref": words["reviews"]["label"]},
        "contact": {
            "title": heading,
            **{name: field[name] for name in ("phone", "whatsapp", "email")},
            **{f"socials.{name}": field[name] for name in ("instagram", "facebook", "tiktok", "x")},
            "hours": words["hours"]["label"],
        },
        "location": {
            "title": heading,
            **{f"address_lines.{n}": field["addressLine"].replace("{n}", str(n + 1)) for n in range(lines)},
            "map_url": field["mapUrl"],
        },
        "footer": {"text": field["footerText"]},
    }  # fmt: skip


def leaves(model: type[BaseModel]) -> list[str]:
    """Each datum a section sends but whether it is hidden: one inside another by its path, each address line apart."""
    paths = []
    for name, field in model.model_fields.items():
        if name == "hidden":
            continue
        if isinstance(field.annotation, type) and issubclass(field.annotation, BaseModel):
            paths += [f"{name}.{inner}" for inner in field.annotation.model_fields]
        elif name == "address_lines":
            paths += [f"{name}.{n}" for n in range(field.metadata[0].max_length)]
        else:
            paths.append(name)
    return paths


def test_every_datum_of_every_section_has_its_word_in_the_order_the_editor_asks_it():
    """A datum the card cannot name would hide which one changes inside its section."""
    sections = {name: field.annotation for name, field in Content.model_fields.items()}
    assert {name: list(FIELD_LABELS[name]) for name in FIELD_LABELS} == {name: leaves(model) for name, model in sections.items()}


@pytest.mark.parametrize("language", ["en", "es"])
def test_each_datum_of_a_section_is_said_with_the_word_the_editor_shows(language):
    with translation.override(language):
        said = {section: {path: str(label) for path, label in labels.items()} for section, labels in FIELD_LABELS.items()}
    assert said == editor_fields(language)
