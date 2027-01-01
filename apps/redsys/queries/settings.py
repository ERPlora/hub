"""The settings as their screen reads them, and what the rest of the app asks of them."""

from django.conf import settings as deployment
from live.context import OperationContext
from live.operations import AI, operation

from apps.redsys import signing_key
from apps.redsys.apps import MANAGE_SETTINGS
from apps.redsys.models import Settings
from apps.redsys.schemas.settings import NoIn, SettingsOut


def current_settings() -> Settings:
    """The business's settings; the factory's, unsaved, until it saves them."""
    return Settings.objects.first() or Settings()


def on_production() -> bool:
    """Whether money is real here: there alone the live environment is used, and a test payment charges nothing, as
    Redsys's test cards are public."""
    return deployment.ERPLORA_ENVIRONMENT == "prod" and not deployment.DEBUG


def ready(settings: Settings) -> bool:
    """Whether there is all a payment is signed with: the merchant, the terminal and a key that can be opened."""
    return bool(settings.merchant_code and settings.terminal and signing_key.of(settings))


def settings_row(settings: Settings) -> dict:
    return {
        "merchant_code": settings.merchant_code,
        "terminal": settings.terminal,
        "key_saved": signing_key.of(settings) is not None,
        "environment": settings.environment,
        "live_allowed": on_production(),
        "test_payments_charge": not on_production(),
        "table_payments": settings.table_payments,
        "ready": ready(settings),
        "key_storage_available": signing_key.storage_available(),
    }


@operation(
    "redsys.settings.get",
    kind="query",
    permission=MANAGE_SETTINGS,
    input=NoIn,
    output=SettingsOut,
    expose_api=True,
    ai=AI(
        description="Reads the Redsys settings, the bank's online terminal customers pay their table's check with: "
        "the merchant code, the terminal, whether its secret key is saved (never the key, which is typed in Redsys › "
        "Settings), the test or live environment, whether customers pay from their table's page and whether the details "
        "are complete to charge.",
        asks={
            "en": (
                "which merchant code and terminal does Redsys have?",
                "is Redsys in test or live?",
                "are the details of the bank's online terminal complete?",
            ),
            "es": (
                "¿qué código de comercio y terminal tiene puestos Redsys?",
                "¿Redsys está en pruebas o en real?",
                "¿están completos los datos del TPV virtual del banco?",
            ),
        },
    ),
)
def get_settings(ctx: OperationContext, data: NoIn) -> dict:
    """Reads the Redsys settings, the bank's online terminal customers pay their table's check with: merchant code,
    terminal and test or live environment.

    It also says whether customers pay from their table's page, whether the details are complete to charge and
    whether a secret key is saved, never the key itself. redsys.settings.update changes them."""
    return settings_row(current_settings())
