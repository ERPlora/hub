"""The inbox's settings are one row per business at most."""

from apps.whatsapp_inbox.models.settings import Settings
from apps.whatsapp_inbox.tests.conftest import HUB_DB, violates

pytestmark = HUB_DB


def test_the_settings_are_a_single_row_with_the_messages_unsigned():
    assert Settings.objects.create().sign_messages is False
    assert violates("whatsapp_inbox_settings_single_row", Settings.objects.create)
