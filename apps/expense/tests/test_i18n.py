"""Every visible text of the expense app has its Spanish translation, compiled and current."""

from pathlib import Path

from django.apps import apps
from django.utils import translation

from apps.expense import models
from apps.expense.queries import card_records, expenses, folder, suppliers
from apps.expense.schemas import settings as settings_schemas
from apps.expense.services import confirmation, sending, uploads
from apps.expense.services import settings as settings_writes
from apps.expense.services import suppliers as supplier_writes
from base.tests.po import (
    catalogue_key,
    compiled_differences,
    config_texts,
    missing_from_catalogue,
    module_texts,
    model_texts,
    untranslated,
)

LOCALE = Path(apps.get_app_config("expense").path) / "locale" / "es" / "LC_MESSAGES"


def visible_texts() -> set:
    """The English source of every lazy text the app shows (store, menu, admin, choices, error messages)."""
    config = apps.get_app_config("expense")
    lazies = [
        *config_texts(config),
        config.files_folder["name"],
        *(name for _path, name in folder.KINDS.values()),
        folder.FOLDER_GONE,
        expenses.EXPENSE_GONE,
        suppliers.SUPPLIER_GONE,
        uploads.ALREADY_CONFIRMED,
        uploads.NOT_KEPT,
        confirmation.STILL_READING,
        confirmation.TO_FILL,
        confirmation.ADD_VAT_LINE,
        confirmation.NOT_CONFIRMED,
        confirmation.POSSIBLE_DUPLICATE,
        card_records.NOT_READ_AGAIN,
        card_records.INVOICE_TAKEN,
        supplier_writes.SUPPLIER_EXISTS,
        *config.permissions.values(),
        *(text for counter in config.bell for text in (counter.label, counter.title, counter.body, counter.action_label)),
        *module_texts(sending, settings_writes),
        settings_schemas.INVALID_EMAIL,
    ]
    lazies += model_texts(
        (models.Supplier, models.Expense, models.ExpenseTaxLine, models.RegistryCounter, models.Settings, models.PeriodEmail)
    )
    for choices in (
        models.Category,
        models.Expense.Kind,
        models.Expense.Status,
        models.Expense.Failure,
        models.Settings.Every,
        models.PeriodEmail.Status,
        models.PeriodEmail.Failure,
    ):
        lazies += list(choices.labels)
    with translation.override("en"):
        return {catalogue_key(text) for text in lazies}


def test_every_entry_has_a_spanish_translation():
    assert untranslated(LOCALE / "django.po") == []


def test_every_visible_text_is_in_the_catalog():
    assert missing_from_catalogue(visible_texts(), LOCALE / "django.po", more_than=40, with_context=8) == set()


def test_the_compiled_catalog_is_current():
    assert compiled_differences(LOCALE) == {}


def test_spanish_texts():
    with translation.override("es"):
        assert str(apps.get_app_config("expense").verbose_name) == "Gastos"
        assert str(models.Expense.Status.TO_REVIEW.label) == "Por revisar"
        assert str(apps.get_app_config("expense").widgets[0].title) == "Gastos del mes"
        assert str(models.Category.SUPPLIES.label) == "Suministros"
        assert str(confirmation.STILL_READING) == "Este gasto aún se está leyendo."
        assert str(card_records.NOT_READ_AGAIN) == "Este documento no se puede volver a leer: rellena el gasto a mano."
        assert str(settings_writes.NO_EMAIL) == "Escribe al menos un correo."
        assert str(apps.get_app_config("expense").bell[0].label) == "Gastos por pagar"
