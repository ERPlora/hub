"""Every visible text of the sale app has its Spanish translation, compiled and current."""

import json
from pathlib import Path

from django.apps import apps
from django.utils import translation
from django.utils.functional import Promise

from apps.sale import models, pricing, queries, schemas, services, table_titles
from apps.sale.tests.conftest import HOST, HUB_DB
from base.tests.po import (
    catalogue_key,
    compiled_differences,
    config_texts,
    missing_from_catalogue,
    model_texts,
    module_texts,
    operation_titles,
    po_entries,
    untranslated,
)

LOCALE = Path(apps.get_app_config("sale").path) / "locale" / "es" / "LC_MESSAGES"


def visible_texts() -> set[str]:
    """The English source of every lazy text the app shows: menu, store, the Home's panels, the manager's approvals
    (with their figures), admin, choices and messages."""
    config = apps.get_app_config("sale")
    lazies = [
        *config_texts(config),
        *(widget.title for widget in config.widgets),
        *config.approvals.values(),
        *(sentence for sentences in getattr(config, "approval_figures", {}).values() for sentence in sentences),
    ]
    lazies += module_texts(queries, services, pricing, schemas, models)
    lazies += list(models.payment_methods.FACTORY_METHOD_NAMES.values())
    lazies += [text for text in model_texts(apps.get_app_config("sale").get_models()) if isinstance(text, Promise)]
    lazies += [
        *models.payment_methods.PaymentMethod.Type.labels,
        *models.settings.Settings.DocumentType.labels,
        *models.orders.Order.Status.labels,
        *models.orders.Order.Source.labels,
        *models.sales.Sale.Status.labels,
    ]
    with translation.override("en"):
        return {catalogue_key(text) for text in lazies} | {table_titles.TABLE_TITLE} | operation_titles("sale")


def test_every_entry_has_a_spanish_translation():
    assert untranslated(LOCALE / "django.po") == []


def test_every_visible_text_is_in_the_catalog():
    """Each text of Ventas / TPV by its whole key, context included: a ``pgettext_lazy`` that goes back to ``_()``, or
    whose context has a typo, is missing from the catalogue, and Spanish says it in English (hub#975)."""
    assert missing_from_catalogue(visible_texts(), LOCALE / "django.po", more_than=250, with_context=2) == set()


def test_the_compiled_catalog_is_current():
    assert compiled_differences(LOCALE) == {}


def test_spanish_texts():
    with translation.override("es"):
        assert str(apps.get_app_config("sale").verbose_name) == "Ventas / TPV"
        assert str(models.payment_methods.FACTORY_METHOD_NAMES["Cash"]) == "Efectivo"
        assert str(models.payment_methods.FACTORY_METHOD_NAMES["Card"]) == "Tarjeta"
        assert (
            str(services.checkout.CUSTOMER_REQUIRED)
            == "Este negocio exige un cliente en cada venta."
        )
        assert (
            str(services.discounts.DISCOUNTS_NOT_ALLOWED) == "Este negocio no permite descuentos."
        )
        # SALE-F27 and F32 (WORKBOOK).
        assert str(services.line_vouchers.VOUCHER_NEEDS_ONE_UNIT) == (
            "Un bono paga una línea de una unidad: separa la línea antes."
        )
        assert str(services.refunds.REFUND_NOTHING) == (
            "Una devolución tiene que devolver dinero o la sesión de un bono."
        )
        assert str(queries.other_apps.SERVICES_UNAVAILABLE).startswith(
            "Servicios no está activa en este negocio"
        )
        # The open price's families are «secciones» everywhere the user reads.
        assert str(queries.departments.DEPARTMENT_NOT_FOUND) == (
            "Esa sección ya no está en este negocio. Recarga la lista y vuelve a intentarlo."
        )
        assert str(schemas.fields.SAY_WHICH_DEPARTMENT_ROW) == (
            "Di qué sección: su id o su nombre."
        )


def test_spanish_says_ventas_own_words_not_an_earlier_apps():
    """The labels Ventas shares in English with an app loaded before it come out in Spanish with its own words
    (hub#560): an open check is «Abierta» like a «Completada» or «Anulada» one, not Demo's «Abierto»; what a line
    carries of Modifiers is its «suplementos» (SALE-F11, and «suplementos en línea propia» beside it), not Clientes'
    «opciones»; a sale is «anulada el» like it is «anulada por», not Clientes' «anulado el»."""
    labels = {
        "Order.status=open": models.orders.Order.Status.OPEN.label,
        "OrderLine.modifiers": models.orders.OrderLine._meta.get_field("modifiers").verbose_name,
        "SaleLine.modifiers": models.sales.SaleLine._meta.get_field("modifiers").verbose_name,
        "Sale.voided_at": models.sales.Sale._meta.get_field("voided_at").verbose_name,
    }
    with translation.override("es"):
        assert {name: str(label) for name, label in labels.items()} == {
            "Order.status=open": "Abierta",
            "OrderLine.modifiers": "suplementos",
            "SaleLine.modifiers": "suplementos",
            "Sale.voided_at": "anulada el",
        }


def test_a_line_names_the_product_data_it_freezes_as_inventory_names_them():
    """A line keeps a frozen copy of its product's category and of the quantity and unit its price refers to: the same
    data as Inventory's product, said with Inventory's words in Ventas' own catalogue too, so Spanish reads them alike
    whichever app is loaded first (hub#560: Ventas said «categoría de producto», «cantidad del precio» and «unidad del
    precio» while the screen showed Inventory's)."""
    own = {msgid: msgstr for msgid, (msgstr, _) in po_entries(LOCALE / "django.po").items()}
    said = {
        "product category": "categoría del producto",
        "price quantity": "cantidad de precio",
        "pricing unit": "unidad de precio",
    }
    assert {msgid: own.get(msgid) for msgid in said} == said
    fields = {"category_id": "product category", "price_quantity": "price quantity", "pricing_unit": "pricing unit"}
    with translation.override("es"):
        for model in (models.orders.OrderLine, models.sales.SaleLine):
            shown = {name: str(model._meta.get_field(name).verbose_name) for name in fields}
            assert shown == {name: said[msgid] for name, msgid in fields.items()}, model.__name__


@HUB_DB
def test_an_error_message_follows_the_language_of_the_request(client, make_user):
    client.force_login(make_user("boss", role="hub_admin"))
    response = client.post(
        "/api/sale/sales/void",
        json.dumps({"sale": "20990101-0001", "reason": "x"}),
        content_type="application/json",
        HTTP_HOST=HOST,
        HTTP_ACCEPT_LANGUAGE="es",
    )
    assert response.status_code == 404
    assert response.json()["error"] == {
        "code": "sale.sale_not_found",
        "message": "Esa venta no existe.",
    }

