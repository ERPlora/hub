"""Every visible text of Redsys has its Spanish translation, compiled and current."""

from pathlib import Path

from django.apps import apps
from django.utils import translation

from apps.redsys import signing_key
from apps.redsys.models import Environment, OrderCounter, Payment, Refund, Settings
from apps.redsys.queries.payments import PAYMENT_NOT_FOUND
from apps.redsys.queries.receipts import NO_SALE
from apps.redsys.schemas.settings import WRITE_THE_KEY, KeyIn
from apps.redsys.services.decisions import DECIDED
from apps.redsys.services.notices import NOT_THIS_BUSINESS
from apps.redsys.services.payments import CHECK_CHANGED, CHECK_PAID, PAY_WITH_STAFF
from apps.redsys.queries.refunds import REFUND_NOT_FOUND
from apps.redsys.services.refund_decisions import ALREADY_SETTLED
from apps.redsys.services.settings import DETAILS_MISSING, LIVE_ONLY_ON_PRODUCTION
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
#: What a refused save says.
REFUSALS = (signing_key.STORAGE_UNAVAILABLE, WRITE_THE_KEY, LIVE_ONLY_ON_PRODUCTION, DETAILS_MISSING)
#: What the table's page tells a customer who cannot pay now, and a payment it asks about that is not there.
NOT_PAID_NOW = (PAY_WITH_STAFF, CHECK_PAID, CHECK_CHANGED, PAYMENT_NOT_FOUND)
CHOICES = (Environment, Payment.Status, Refund.Reason, Refund.Status)
#: What the staff is told when a payment is already decided, or has no receipt to print.
STAFF_REFUSALS = (DECIDED, NO_SALE)


def visible_texts() -> set[str]:
    """The English source of every lazy text the app shows: its name, its permissions, its notices of the notification
    centre, what the admin paints and what a refused save says."""
    config = apps.get_app_config("redsys")
    # The field every single row has is base's, translated in base's catalogue.
    base_s = {SingleRow._meta.get_field("singleton").verbose_name}
    lazies = [
        *config_texts(config),
        *config.permissions.values(),
        *(text for counter in config.bell for text in (counter.label, counter.title, counter.body, counter.action_label)),
        *(text for text in model_texts((Settings, Payment, Refund, OrderCounter)) if text not in base_s),
        *(label for choices in CHOICES for label in choices.labels),
        *REFUSALS,
        *NOT_PAID_NOW,
        *STAFF_REFUSALS,
        NOT_THIS_BUSINESS,
        ALREADY_SETTLED,
        REFUND_NOT_FOUND,
    ]
    with translation.override("en"):
        return {catalogue_key(text) for text in lazies} | {KeyIn.model_fields["key"].title}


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


def test_what_a_refused_save_says_in_spanish():
    with translation.override("es"):
        assert [str(text) for text in REFUSALS] == [
            "No se puede guardar la clave secreta en este momento.",
            "Escribe la clave secreta.",
            "El entorno real solo se puede elegir en el Hub de producción.",
            "Pon primero los datos de tu TPV virtual.",
        ]


def test_what_a_customer_who_cannot_pay_now_is_told_in_spanish():
    with translation.override("es"):
        assert [str(text) for text in NOT_PAID_NOW] == [
            "Esta cuenta se paga con el personal.",
            "Esta cuenta ya está pagada.",
            "La cuenta ha cambiado. Revísala y vuelve a pagar.",
            "Ese pago no existe.",
        ]


def test_what_a_notice_that_is_not_the_business_s_is_answered_in_spanish():
    with translation.override("es"):
        assert str(NOT_THIS_BUSINESS) == "Este aviso no es de un pago de este negocio."


def test_what_a_person_who_settles_a_refund_settled_meanwhile_or_gone_is_told_in_spanish():
    with translation.override("es"):
        assert [str(ALREADY_SETTLED), str(REFUND_NOT_FOUND)] == ["Esta devolución ya está resuelta.", "Esa devolución no existe."]


def test_what_the_staff_is_told_of_a_payment_it_cannot_decide_or_print_in_spanish():
    with translation.override("es"):
        assert [str(text) for text in STAFF_REFUSALS] == [
            "Este pago ya está decidido.",
            "Este pago no tiene venta, así que no tiene tique.",
        ]
