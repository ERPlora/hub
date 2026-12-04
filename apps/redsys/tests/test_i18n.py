"""Every visible text of Redsys has its Spanish translation, compiled and current."""

from pathlib import Path

from django.apps import apps
from django.utils import translation

from apps.redsys.models import Environment, OrderCounter, Payment, Refund, Settings
from base.models.single_row import SingleRow
from base.tests.po import (
    catalogue_key,
    compiled_differences,
    config_texts,
    missing_from_catalogue,
    model_texts,
    untranslated,
)

LOCALE = Path(apps.get_app_config("redsys").path) / "locale" / "es" / "LC_MESSAGES"
CHOICES = (Environment, Payment.Status, Refund.Reason, Refund.Status)


def visible_texts() -> set[str]:
    """The English source of every lazy text the app shows: its name, its permissions and what the admin paints."""
    config = apps.get_app_config("redsys")
    # The field every single row has is base's, translated in base's catalogue.
    base_s = {SingleRow._meta.get_field("singleton").verbose_name}
    lazies = [
        *config_texts(config),
        *config.permissions.values(),
        *(text for text in model_texts((Settings, Payment, Refund, OrderCounter)) if text not in base_s),
        *(label for choices in CHOICES for label in choices.labels),
    ]
    with translation.override("en"):
        return {catalogue_key(text) for text in lazies}


def test_every_entry_has_a_spanish_translation():
    assert untranslated(LOCALE / "django.po") == []


def test_every_visible_text_is_in_the_catalog():
    assert missing_from_catalogue(visible_texts(), LOCALE / "django.po", more_than=30, with_context=5) == set()


def test_the_compiled_catalog_is_current():
    assert compiled_differences(LOCALE) == {}


def test_spanish_texts():
    config = apps.get_app_config("redsys")
    with translation.override("es"):
        assert str(config.verbose_name) == "Redsys"
        assert {name: str(label) for name, label in config.permissions.items()} == {
            "redsys.view_payment": "Ver los pagos online e imprimir su tique",
            "redsys.change_payment": "Decidir los pagos online y sus devoluciones",
            "redsys.manage_settings": "Cambiar los ajustes de Redsys",
            "redsys.pay": "Empezar un pago desde la página de una mesa",
            "redsys.notify": "Recibir los avisos de pago de Redsys",
        }
        assert [str(label) for label in Payment.Status.labels] == [
            "Sin confirmar", "Pagado", "No pagado", "Devolución pendiente", "Devuelto", "Devuelto en parte", "Pago de prueba",
        ]  # fmt: skip
        assert [str(label) for label in Environment.labels] == ["Pruebas", "Real"]
        assert [str(label) for label in Refund.Reason.labels] == ["Ventas no lo cobró", "Venta devuelta", "Venta anulada"]
        assert [str(label) for label in Refund.Status.labels] == ["Pendiente", "Pidiéndola a Redsys", "Hecha", "No hecha"]
