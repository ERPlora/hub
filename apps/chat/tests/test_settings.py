"""The chat's settings: open to customers and with its website button until the owner or the administrator changes
them, with the page's address for its link and its QR code."""

import pytest
from live.errors import PermissionDenied
from live.operations import INTERNAL, get

from apps.chat import events
from apps.chat.models import Settings
from apps.chat.schemas import NoIn, SettingsIn, SettingsOut

from .conftest import HUB_DB, A, ctx_for, run
from .conftest import events as recorded

pytestmark = HUB_DB


def test_declarations():
    read, write = get("chat.settings.get"), get("chat.settings.update")
    assert (read.kind, read.permission, read.input, read.output) == ("query", "chat.manage", NoIn, SettingsOut)
    assert (write.kind, write.permission, write.input, write.output) == ("command", "chat.manage", SettingsIn, SettingsOut)
    assert read.ai_spec() == write.ai_spec() == INTERNAL
    # Only its database: a cut before the COMMIT runs it again.
    assert write.repeatable is True


def test_without_settings_the_chat_is_open_with_its_button():
    settings = run("chat.settings.get")
    assert (settings.open, settings.website_button) == (True, True)
    assert settings.page_url.endswith(f"/p/{A.key}/chat")


def test_closing_the_chat_is_kept_and_told_once():
    closed = run("chat.settings.update", {"open": False}, ctx_for(actor="marta"))
    assert (closed.open, closed.website_button) == (False, True)
    row = Settings.objects.get()
    assert (row.is_open, row.updated_by) == (False, "marta")
    assert recorded(events.SETTINGS_UPDATED) == [{"id": str(row.id)}]
    run("chat.settings.update", {"open": False})
    assert len(recorded(events.SETTINGS_UPDATED)) == 1
    assert run("chat.settings.update", {"open": True}).open is True


def test_the_website_button_is_switched_alone():
    hidden = run("chat.settings.update", {"website_button": False})
    assert (hidden.open, hidden.website_button) == (True, False)


def test_only_whoever_manages_the_chat_reads_and_changes_it():
    for role in ("hub_manager", "hub_employee"):
        with pytest.raises(PermissionDenied):
            run("chat.settings.get", ctx=ctx_for(role))
        with pytest.raises(PermissionDenied):
            run("chat.settings.update", {"open": False}, ctx_for(role))
