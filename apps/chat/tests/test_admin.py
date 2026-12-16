"""Django admin of Chat: its settings and its conversations, read only. A conversation's key is never shown, not even
its hash, nor what the customer wrote: the admin is support's window."""

import pytest
from django.contrib import admin
from django.contrib.auth import get_user_model
from django.test import RequestFactory

from apps.chat.admin import ConversationAdmin, SettingsAdmin
from apps.chat.models import Conversation, Settings

from .conftest import HUB_DB


@pytest.fixture
def staff_request(db):
    """A request of the platform's staff to the admin, which may see everything."""
    request = RequestFactory().get("/admin/")
    request.user = get_user_model().objects.create_superuser(username="root", password="pw", email="root@example.com")
    return request


@pytest.mark.parametrize(("model", "model_admin"), [(Settings, SettingsAdmin), (Conversation, ConversationAdmin)])
def test_both_models_are_registered_read_only(model, model_admin):
    assert isinstance(admin.site._registry[model], model_admin)


@HUB_DB
@pytest.mark.parametrize("model", [Settings, Conversation])
def test_nobody_adds_changes_or_deletes_from_the_admin(staff_request, model):
    request = staff_request
    model_admin = admin.site._registry[model]
    assert model_admin.has_view_permission(request) is True
    assert model_admin.has_add_permission(request) is False
    assert model_admin.has_change_permission(request) is False
    assert model_admin.has_delete_permission(request) is False


def test_the_key_of_a_conversation_and_what_the_customer_wrote_never_show():
    shown = set(ConversationAdmin.list_display) | set(ConversationAdmin.fields)
    assert not shown & {"token_hash", "email", "last_message_preview"}
