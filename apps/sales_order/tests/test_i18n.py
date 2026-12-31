"""Every visible text of Sales orders has its Spanish translation, compiled and current."""

from pathlib import Path

from django.apps import apps
from django.utils import translation

from apps.sales_order import prices
from apps.sales_order.models import OrderCounter, SalesOrder, SalesOrderLine
from apps.sales_order.queries import orders as order_reads
from apps.sales_order.schemas import orders as order_schemas
from apps.sales_order.services import delivery, orders
from base.tests.po import (
    catalogue_key,
    compiled_differences,
    config_texts,
    missing_from_catalogue,
    model_texts,
    untranslated,
)

LOCALE = Path(apps.get_app_config("sales_order").path) / "locale" / "es" / "LC_MESSAGES"


def visible_texts() -> set[str]:
    """The English source of every lazy text the app shows (the store, its permissions, the admin, the refusals)."""
    lazies = [
        *config_texts(apps.get_app_config("sales_order")),
        *model_texts((SalesOrder, SalesOrderLine, OrderCounter)),
        *SalesOrder.Status.labels,
        *SalesOrder.Payment.labels,
        order_reads.NOT_PENDING,
        orders.PRODUCT_GONE,
        orders.PRODUCT_UNKNOWN,
        orders.CUSTOMER_GONE,
        orders.DELIVERY_PAST,
        order_reads.GONE,
        prices.NO_TAX_RULE,
        order_schemas.NO_ORDER,
        order_schemas.SAME_PRODUCT,
        order_schemas.NO_LINES,
    ]
    with translation.override("en"):
        return {catalogue_key(text) for text in lazies}


def test_every_entry_has_a_spanish_translation():
    assert untranslated(LOCALE / "django.po") == []


def test_every_visible_text_is_in_the_catalog():
    assert missing_from_catalogue(visible_texts(), LOCALE / "django.po", more_than=5, with_context=1) == set()


def test_the_compiled_catalog_is_current():
    assert compiled_differences(LOCALE) == {}


def test_spanish_texts():
    config = apps.get_app_config("sales_order")
    with translation.override("es"):
        assert str(config.verbose_name) == "Pedidos de venta"
        assert str(config.permissions["sales_order.view"]) == "Ver los pedidos de venta"
        assert [str(nav.label) for nav in config.navigation] == ["Nuevo pedido", "Pedidos"]
        assert [str(label) for label in SalesOrder.Status.labels] == ["Pendiente de entrega", "Facturado", "Cancelado"]
        assert [str(label) for label in SalesOrder.Payment.labels] == ["A crédito", "Efectivo", "Transferencia"]
        assert str(order_reads.NOT_PENDING) == "Este pedido ya no está pendiente de entrega."
        assert str(delivery.UNWEIGHED % {"count": 2}) == "Faltan por pesar 2 líneas."
        assert translation.gettext("Cash") == "Efectivo"
        assert str(prices.NO_TAX_RULE) % {"name": "Rosas", "category": "Flores"} == (
            "«Rosas» no se puede pedir todavía: ninguna regla fiscal se aplica aquí a su categoría fiscal «Flores». "
            "Crea su regla en Impuestos › Reglas."
        )
