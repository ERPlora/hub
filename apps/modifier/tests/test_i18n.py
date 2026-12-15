"""Every visible text of the modifier app has its Spanish translation, compiled and current."""

from pathlib import Path

import pytest
from django.apps import apps
from django.utils import translation

from apps.modifier import queries, schemas, services
from apps.modifier.models import ModifierGroup, ModifierLink, ModifierOption
from apps.modifier.queries import selection
from apps.modifier.services.options import GROUP_FULL
from base.tests.po import (
    catalogue_key,
    compiled_differences,
    config_texts,
    missing_from_catalogue,
    model_texts,
    module_texts,
    operation_titles,
    untranslated,
)

LOCALE = Path(apps.get_app_config("modifier").path) / "locale" / "es" / "LC_MESSAGES"


def visible_texts() -> set[str]:
    """The English source of every lazy text the app shows (menu, store, admin, messages) and the titles of its
    schemas."""
    config = apps.get_app_config("modifier")
    lazies = [
        *config_texts(config),
    ]
    lazies += module_texts(queries, services, schemas)
    lazies += model_texts((ModifierGroup, ModifierOption, ModifierLink))
    with translation.override("en"):
        return {catalogue_key(text) for text in lazies} | operation_titles("modifier")


def test_every_entry_has_a_spanish_translation():
    assert untranslated(LOCALE / "django.po") == []


def test_every_visible_text_is_in_the_catalog():
    """Each text of Suplementos by its whole key, context included: a ``pgettext_lazy`` that goes back to ``_()``, or
    whose context has a typo, is missing from the catalogue, and Spanish says it in English (hub#975)."""
    assert missing_from_catalogue(visible_texts(), LOCALE / "django.po", more_than=40, with_context=1) == set()


def test_the_compiled_catalog_is_current():
    assert compiled_differences(LOCALE) == {}


def test_spanish_texts_of_the_workbook():
    with translation.override("es"):
        config = apps.get_app_config("modifier")
        assert str(config.verbose_name) == "Suplementos"
        assert str(config.navigation[0].label) == "Suplementos"
        assert str(queries.reads.GROUP_NOT_FOUND) == "Este grupo no existe."
        assert (
            str(selection.OPTION_NOT_OFFERED)
            == "Esta opción no se ofrece con este producto."
        )
        assert (
            str(selection.CHOICE_BELOW_MIN) % {"min": 1, "group": "Punto"}
            == "Elige al menos 1 en «Punto»."
        )
        assert (
            str(selection.CHOICE_ABOVE_MAX) % {"max": 2, "group": "Salsas"}
            == "Elige como mucho 2 en «Salsas»."
        )
        assert (
            str(selection.OPTION_REPEATED) % {"option": "Queso"}
            == "«Queso» no se puede repetir."
        )
        assert str(selection.PRICE_BELOW_ZERO) % {"product": "Tostada"} == (
            "Estas opciones dejan el precio de «Tostada» por debajo de cero."
        )
        assert str(selection.PRICED_BY_MEASURE) % {"product": "Jamón"} == (
            "«Jamón» se vende a peso o por medida: no admite una opción con suplemento."
        )
        assert str(services.writes.GROUP_NAME_TAKEN) == "Ya hay un grupo con ese nombre."
        assert (
            str(services.defaults.TOO_MANY_DEFAULTS)
            == "Este grupo tiene más opciones por defecto que su máximo."
        )
        assert str(services.writes.LINK_EXISTS) == "Este grupo ya se aplica ahí."
        assert str(services.recovery.OPTION_LEFT) % {"option": "Alioli", "why": "x"} == "volvió sin su opción «Alioli»: x"
        assert str(services.recovery.DEFAULT_KEPT) % {"chosen": "Ketchup"} == (
            "volvió sin venir elegida por defecto: su grupo ya viene con «Ketchup»"
        )
        # What Recoveries counts apart of a separate copy (BASE-F114, MODIFIER-F10).
        assert [str(one.label) for one in config.recoverable_from_copy()] == [
            "Grupos de suplementos",
            "Opciones de suplementos",
            "Grupos de suplementos de categorías",
            "Grupos de suplementos de productos",
        ]
        assert str(services.writes.OWN_LINE_NOT_POSITIVE) == (
            "Una opción con su propia categoría fiscal se cobra en una línea aparte: su suplemento tiene que ser "
            "mayor que cero."
        )
        assert (
            str(schemas.groups.MAX_BELOW_MIN)
            == "El máximo no puede ser menor que el mínimo (0 = sin techo)."
        )


def test_spanish_says_modifiers_own_words_not_an_earlier_apps():
    """The texts modifier shares in English with an app loaded before it come out in Spanish with modifier's words
    (hub#663): the kitchen name of a group and of an option is «nombre en la comanda», as the group and option forms
    say it, not Menús' «nombre de cocina»; a tax category Taxes does not have is «Esa categoría fiscal…», said as
    Inventario says it next to the same tax category field, the sense and the gender being the same."""
    texts = {
        "ModifierGroup.kitchen_name": ModifierGroup._meta.get_field(
            "kitchen_name"
        ).verbose_name,
        "ModifierOption.kitchen_name": ModifierOption._meta.get_field(
            "kitchen_name"
        ).verbose_name,
        "TAX_CATEGORY_UNKNOWN": services.options.TAX_CATEGORY_UNKNOWN,
    }
    with translation.override("es"):
        said = {name: str(text) for name, text in texts.items()}
    assert said == {
        "ModifierGroup.kitchen_name": "nombre en la comanda",
        "ModifierOption.kitchen_name": "nombre en la comanda",
        "TAX_CATEGORY_UNKNOWN": "Esa categoría fiscal no existe en Impuestos.",
    }


def test_the_lists_of_a_replacement_are_titled_as_the_group_form_says_them():
    with translation.override("es"):
        assert [translation.gettext(schemas.fields.CATEGORIES), translation.gettext(schemas.fields.PRODUCTS)] == [
            "Categorías",
            "Productos",
        ]


@pytest.mark.parametrize(
    ("message", "values", "language", "said"),
    [
        (GROUP_FULL, {"max": 1}, 'en', 'A group holds at most 1 option.'),
        (GROUP_FULL, {"max": 1}, 'es', 'Un grupo admite como mucho 1 opción.'),
        (GROUP_FULL, {"max": 2}, 'es', 'Un grupo admite como mucho 2 opciones.'),
    ],
)
def test_a_count_is_said_in_the_singular_or_the_plural(message, values, language, said):
    with translation.override(language):
        assert message % values == said
