"""The WhatsApp channel's model: its key, its defaults and one row per database."""

from apps.whatsapp_inbox.models.channel import Channel
from apps.whatsapp_inbox.tests.conftest import HUB_DB, violates

pytestmark = HUB_DB


def test_keys_are_uuid7():
    channel = Channel.objects.create()
    assert channel.pk.version == 7


def test_defaults():
    channel = Channel.objects.create()
    assert (channel.status, channel.phone_number, channel.version, channel.synced_at) == ("not_connected", "", 0, None)


def test_one_channel_row_per_database():
    Channel.objects.create()
    assert violates("whatsapp_inbox_channel_one_per_host", Channel.objects.create)

