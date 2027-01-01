"""Reading the inbox's settings (WHATSAPP_INBOX-F40)."""

from apps.whatsapp_inbox.models.settings import Settings
from apps.whatsapp_inbox.tests.conftest import HUB_DB, run

pytestmark = HUB_DB


def test_without_anything_saved_the_messages_are_not_signed_and_the_agent_answers():
    assert run("whatsapp_inbox.settings.get").model_dump() == {"sign_messages": False, "auto_reply": True}
    assert not Settings.objects.exists()


def test_it_reads_what_was_saved():
    Settings.objects.create(sign_messages=True)
    assert run("whatsapp_inbox.settings.get").sign_messages is True
