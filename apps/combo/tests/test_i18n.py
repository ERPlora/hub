"""Every visible text of the combo app has its Spanish translation, compiled and current."""

import gettext
from pathlib import Path

import pytest
from django.apps import apps
from django.utils import translation

from apps.combo import queries, schemas, services
from apps.combo.models import ChoiceGroup, ChoiceOption, Combo
from apps.combo.services.choices import TOO_MANY_OPTIONS
from apps.combo.services.courses import TOO_MANY_GROUPS
from base.tests.po import (
    catalogue_key,
    compiled_differences,
    config_texts,
    missing_from_catalogue,
    model_texts,
    module_texts,
    operation_titles,
    placeholders_lost,
    untranslated,
)

LOCALE = Path(apps.get_app_config("combo").path) / "locale" / "es" / "LC_MESSAGES"
MODELS = (Combo, ChoiceGroup, ChoiceOption)


def visible_texts() -> set[str]:
    """The English source of every lazy text the app shows (menu, store, admin, choices, messages) and the titles of
    its schemas."""
    config = apps.get_app_config("combo")
    lazies = [
        *config_texts(config),
        *module_texts(queries, services, schemas),
        *Combo.SupplyKind.labels,
    ]
    lazies += model_texts(MODELS)
    with translation.override("en"):
        return {catalogue_key(text) for text in lazies} | operation_titles("combo")


def test_every_entry_has_a_spanish_translation():
    assert untranslated(LOCALE / "django.po") == []


def test_every_visible_text_is_in_the_catalog():
    """Each text of Combos by its whole key, context included (hub#975): a ``pgettext_lazy`` that goes
    back to ``_()``, or whose context has a typo, is missing from the catalogue, and Spanish says it in English."""
    assert missing_from_catalogue(visible_texts(), LOCALE / "django.po", more_than=60, with_context=1) == set()


def test_the_compiled_catalog_is_current():
    assert compiled_differences(LOCALE) == {}


def test_the_card_says_each_title_with_combos_own_spanish():
    """A title combo shares with an app installed before it («Products», «SKU» with Inventory) is said with that
    app's Spanish, so combo's own entry would be dead text: they have to say the same."""
    with (LOCALE / "django.mo").open("rb") as compiled:
        own = gettext.GNUTranslations(compiled)
    titles = operation_titles("combo")
    assert {"Products", "SKU"} <= titles
    with translation.override("es"):
        assert {title: translation.gettext(title) for title in titles} == {
            title: own.gettext(title) for title in titles
        }


def test_spanish_texts_are_the_old_modules():
    with translation.override("es"):
        config = apps.get_app_config("combo")
        assert str(config.verbose_name) == "Menús y combos"
        assert [str(nav.label) for nav in config.navigation] == ["Menús"]
        assert [str(label) for label in Combo.SupplyKind.labels] == ["En el local", "Para llevar"]
        assert str(services.menus.TAX_REQUIRED) == (
            "Un menú que se consume en el local necesita su propio tipo de IVA: sin él no se puede facturar."
        )
        assert str(schemas.fields.CEILING_BELOW_FLOOR) % {"max": 1, "min": 2} == (
            "El máximo (1) queda por debajo del mínimo (2): nadie podría satisfacer nunca este plato."
        )
        assert str(queries.reads.COMBO_NOT_FOUND) == "Ese menú no existe en este negocio."


@pytest.mark.parametrize(
    ("language", "rule"),
    [
        (
            "en",
            "one line when it is eaten in or all its dishes are taxed the same, split per dish when it is sold to "
            "take away and they are not, while the stock of every dish goes down.",
        ),
        (
            "es",
            "una línea si se consume en el local o si todos sus platos tributan igual, repartido por plato si se "
            "vende para llevar y no tributan igual, mientras baja el stock de cada plato.",
        ),
    ],
)
def test_the_store_says_when_the_till_splits_the_vat_of_a_menu(language, rule):
    with translation.override(language):
        assert str(apps.get_app_config("combo").description).endswith(rule)


def test_placeholders_survive_the_translation():
    assert placeholders_lost(LOCALE / "django.po") == []


@pytest.mark.parametrize(
    ("message", "values", "language", "said"),
    [
        (TOO_MANY_GROUPS, {"max": 1}, 'en', 'A menu holds 1 course at most.'),
        (TOO_MANY_GROUPS, {"max": 1}, 'es', 'Un menú admite como mucho 1 plato.'),
        (TOO_MANY_GROUPS, {"max": 2}, 'es', 'Un menú admite como mucho 2 platos.'),
        (TOO_MANY_OPTIONS, {"max": 1}, 'en', 'A course holds 1 choice at most.'),
        (TOO_MANY_OPTIONS, {"max": 1}, 'es', 'Un plato admite como mucho 1 elección.'),
        (TOO_MANY_OPTIONS, {"max": 2}, 'es', 'Un plato admite como mucho 2 elecciones.'),
    ],
)
def test_a_count_is_said_in_the_singular_or_the_plural(message, values, language, said):
    with translation.override(language):
        assert message % values == said
