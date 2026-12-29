"""Chat declares its module metadata, its menu entries, its public page, its permissions and what each role gets."""

import re
import uuid

from django.apps import apps
from django.conf import settings
from django.utils import translation
from live.assistant import risk
from live.meta import Category, Help, LiveAppConfig, module_configs, permissions_for_role
from live.operations import registry

from apps.chat.keys import key_for
from base import public_door
from base.assistant.tools import is_tool
from base.home.shown_modules import shell_icon


def chat():
    return apps.get_app_config("chat")


def test_chat_is_a_free_module_on_top_of_clients():
    config = chat()
    assert isinstance(config, LiveAppConfig)
    assert config in module_configs()
    assert (config.name, config.kind, config.requires) == ("apps.chat", "app", ["customer"])
    assert config.category is Category.PEOPLE
    assert config.premium is False
    assert config.icon == "ion:chatbubbles-outline"


def test_chat_has_the_store_metadata():
    config = chat()
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)
    assert config.verticals == []
    assert config.listed is True


def test_chat_comes_after_clients_in_the_installed_apps():
    assert settings.INSTALLED_APPS.index("apps.chat") > settings.INSTALLED_APPS.index("apps.customer")


def test_the_assistant_does_what_the_team_does_on_its_screens():
    assert "chat" in settings.LIVE_ASSISTANT_ASKS_REQUIRED
    assert sorted(op.name for op in registry.values() if op.app_label == "chat" and is_tool(op)) == [
        "chat.attachment.get",
        "chat.conversation.block",
        "chat.conversation.count_unread",
        "chat.conversation.get",
        "chat.conversation.list",
        "chat.conversation.notices",
        "chat.conversation.read",
        "chat.conversation.set_status",
        "chat.conversation.unblock",
        "chat.message.list",
        "chat.message.send",
        "chat.page.qr",
        "chat.settings.get",
        "chat.settings.update",
    ]


def test_no_automation_answers_closes_or_blocks_alone():
    asks_a_person = {op.name for op in registry.values() if op.app_label == "chat" and risk(op) == "high"}
    assert asks_a_person == {
        "chat.conversation.block",
        "chat.conversation.set_status",
        "chat.conversation.unblock",
        "chat.message.send",
    }


def test_the_help_window_has_its_help():
    assert isinstance(chat().help, Help)


def test_the_chat_page_is_a_public_page_of_its_own_at_the_root_of_the_business_s_address_with_a_light_bundle():
    assert chat().public_pages == {"chat": "chat.public"}
    key = chat().public_root_pages["chat"]
    # Not the SPA: a light page of its own, which the door serves with that entry of the build (base.public_page).
    assert public_door.pages()["chat"] == public_door.Entry(
        "chat", "chat.public", 28 * 1024 * 1024, framed=True, root_key=key, bundle="frontend/chat-page.ts"
    )


def test_the_address_of_the_page_takes_every_key_the_chat_gives_and_nothing_longer_or_shorter():
    key = re.compile(chat().public_root_pages["chat"])
    for email in ("carmen@example.com", " LUIS@Example.com", "x@y.es"):
        given = key_for(uuid.uuid4(), email)
        assert key.fullmatch(given)
        assert not key.fullmatch(given[:-1]) and not key.fullmatch(f"{given}A")
    assert not key.fullmatch("conversations")


def test_its_own_host_frames_the_chat_page_in_the_website_s_window():
    assert chat().public_framed == {"chat"}


def test_the_page_takes_the_files_of_a_message_in_base64():
    # 20 MB of files grow a third in base64, beside the message's own text.
    assert chat().public_body_bytes == 28 * 1024 * 1024


def test_the_whole_team_answers_and_only_the_owner_and_the_administrator_manage_the_chat():
    configs = [chat()]
    assert set(chat().permissions) == {"chat.reply", "chat.manage", "chat.public"}
    assert permissions_for_role(configs, "hub_owner") >= {"chat.reply", "chat.manage", "chat.public"}
    assert permissions_for_role(configs, "hub_admin") >= {"chat.reply", "chat.manage", "chat.public"}
    assert permissions_for_role(configs, "hub_manager") == {"chat.reply"}
    assert permissions_for_role(configs, "hub_employee") == {"chat.reply"}


def test_the_system_s_own_permission_is_nobody_s():
    assert "chat.receive" not in chat().permissions


def test_its_screens_are_the_conversations_for_the_whole_team_and_the_settings_for_whoever_manages():
    assert [(entry.path, entry.permission) for entry in chat().navigation] == [
        ("/chat/conversations", "chat.reply"),
        ("/chat/settings", "chat.manage"),
    ]
    with translation.override("es"):
        assert [str(entry.label) for entry in chat().navigation] == ["Conversaciones", "Ajustes"]


def test_my_apps_and_the_launcher_show_the_chat_by_its_own_icon():
    # The shell paints a module with its first menu entry's icon: a gear would make the chat's tile read «Settings».
    assert shell_icon(chat()) == chat().icon == "ion:chatbubbles-outline"


def test_an_export_of_the_business_leaves_the_chat_out():
    # Its settings are each business's own; its conversations, messages, files and blocked visitors are history.
    assert chat().blueprint_stays == {
        "Settings": "settings",
        "Conversation": "history",
        "Message": "history",
        "Attachment": "history",
        "BlockedEmail": "history",
    }
