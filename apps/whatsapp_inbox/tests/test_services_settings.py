"""Whether the inbox's messages are signed (WHATSAPP_INBOX-F40): one setting of the business, off until turned on."""

import pytest
from live.errors import PermissionDenied

from apps.whatsapp_inbox.models.settings import Settings
from apps.whatsapp_inbox.tests.conftest import HUB_DB, ctx_for, events, run

pytestmark = HUB_DB

UPDATE = "whatsapp_inbox.settings.update"


def test_turning_it_on_is_kept_once_and_announced():
    assert run(UPDATE, {"sign_messages": True}).sign_messages is True
    assert run(UPDATE, {"sign_messages": True}).sign_messages is True
    row = Settings.objects.get()
    assert (row.sign_messages, row.updated_by) == (True, "tester")
    assert events("whatsapp_inbox.settings.updated") == [{"id": str(row.id)}]


def test_nothing_sent_changes_nothing():
    run(UPDATE, {"sign_messages": True})
    assert run(UPDATE, {}).sign_messages is True


@pytest.mark.parametrize("role", ["hub_manager", "hub_employee"])
def test_only_who_configures_changes_or_reads_it(role):
    for name in (UPDATE, "whatsapp_inbox.settings.get"):
        with pytest.raises(PermissionDenied):
            run(name, {}, ctx_for(role))


def test_turning_the_answers_off_leaves_the_signature_as_it_was():
    run(UPDATE, {"sign_messages": True})
    assert run(UPDATE, {"auto_reply": False}).model_dump() == {"sign_messages": True, "auto_reply": False}
