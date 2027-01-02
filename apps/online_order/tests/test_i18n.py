"""Every visible text of Online orders has its Spanish translation, compiled and current."""

from pathlib import Path

from django.apps import apps
from django.utils import translation

from apps.online_order import delivery_order, order_prices, pickup, queries, schemas, services
from apps.online_order.queries import set_menus
from apps.online_order.models import DeliveryPostalCode, DeliveryZone, Order, OrderLine, Settings, TableCode
from apps.online_order.queries import delivery_zones as zone_reads
from apps.online_order.queries import ordering_ahead, qr_cards
from apps.online_order.services import attempts, delivery_zones
from base.tests.po import (
    catalogue_key,
    compiled_differences,
    config_texts,
    missing_from_catalogue,
    model_texts,
    untranslated,
)

LOCALE = Path(apps.get_app_config("online_order").path) / "locale" / "es" / "LC_MESSAGES"


def visible_texts() -> set[str]:
    """The English source of every lazy text the app shows (the store, its permissions, the admin, what the table's
    page is told when its order is refused)."""
    lazies = [
        *config_texts(apps.get_app_config("online_order")),
        *model_texts((TableCode, Order, OrderLine, Settings, DeliveryZone, DeliveryPostalCode)),
        services.TOO_MANY_ORDERS,
        order_prices.NOT_ON_MENU,
        set_menus.NOT_ON_MENU,
        services.DECIDED,
        services.CLOSED,
        pickup.PICKUP_PAST,
        *pickup.CLOSED_AT.values(),
        *pickup.UNNAMED_TITLE.values(),
        queries.ORDER_NOT_FOUND,
        queries.DELETED_TABLE,
        queries.DELETED_CUSTOMER,
        delivery_zones.POSTAL_CODE_TAKEN,
        zone_reads.ZONE_NOT_FOUND,
        schemas.delivery_zones.POSTAL_CODES_TITLE,
        ordering_ahead.PICKUP_OFF,
        ordering_ahead.DELIVERY_OFF,
        delivery_order.NO_DELIVERY_ZONE,
        delivery_order.BELOW_MINIMUM,
        delivery_order.NO_ADDRESS,
        delivery_order.DELIVERY_LINE,
        qr_cards.NO_QR_CODES,
        attempts.ORDER_REUSED,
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
    config = apps.get_app_config("online_order")
    with translation.override("es"):
        assert str(config.verbose_name) == "Pedidos online"
        assert str(config.permissions["online_order.view_qr_code"]) == "Ver los QR de las mesas"
        assert str(config.permissions["online_order.change_qr_code"]) == "Regenerar los QR de las mesas"
        assert str(config.permissions["online_order.view_order"]) == "Ver los pedidos de las mesas"
        assert str(config.permissions["online_order.change_order"]) == "Aceptar o rechazar los pedidos de las mesas"
        assert str(config.permissions["online_order.manage_settings"]) == "Cambiar los ajustes de Pedidos online"
        assert [str(nav.label) for nav in config.navigation] == ["Códigos QR", "Pedidos", "Ajustes"]
        assert config.bell[0].title % {"count": 2} == "2 pedidos por aceptar"
        waiting = "Espera un encargo para recoger o a domicilio: acéptalo o recházalo."
        assert config.bell[0].body % {"count": 1} == waiting
        waiting = "Esperan encargos para recoger o a domicilio: acéptalos o recházalos."
        assert config.bell[0].body % {"count": 2} == waiting
        assert str(services.DECIDED) == "Este pedido ya está decidido."
        assert str(services.CLOSED) == "Ahora no se aceptan pedidos. Pregunta al personal."
        taken = delivery_zones.POSTAL_CODE_TAKEN % {"postal_code": "28001", "zone": "Centro"}
        assert taken == "El código postal 28001 ya está en la zona Centro."
        assert str(zone_reads.ZONE_NOT_FOUND) == "Esta zona de reparto no existe."
        assert translation.gettext(schemas.delivery_zones.POSTAL_CODES_TITLE) == "Códigos postales"
        assert str(pickup.CLOSED_AT["delivery"]) == "A esa hora no se entrega: elige una hora dentro del horario de hoy."
        assert str(ordering_ahead.DELIVERY_OFF) == "Este negocio no acepta encargos a domicilio ahora."
        assert str(delivery_order.NO_DELIVERY_ZONE) == "No llevamos pedidos a ese código postal."
        assert str(qr_cards.NO_QR_CODES) == "Ninguna de esas mesas tiene QR todavía: genéralo primero."
        minimum = delivery_order.BELOW_MINIMUM % {"amount": "15,00 €"}
        assert minimum == "El pedido mínimo a domicilio en tu zona es de 15,00 €: añade algo más."
        assert str(delivery_order.NO_ADDRESS) == "Este encargo ya no tiene dirección de entrega: recházalo."
        assert str(delivery_order.DELIVERY_LINE) == "Envío"
        assert str(pickup.UNNAMED_TITLE["delivery"]) % {"time": "21:30"} == "A domicilio · 21:30"
        reused = "Tu pedido ya se había enviado, tal como estaba antes de tus últimos cambios. Si lo envías otra vez, llegará otro pedido."
        assert str(attempts.ORDER_REUSED) == reused
