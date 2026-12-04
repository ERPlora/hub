"""Chat declares its module metadata, its menu entry, its public page, its permissions and what each role gets."""

from django.apps import apps
from django.conf import settings
from live.meta import Category, LiveAppConfig, module_configs, permissions_for_role
from live.operations import registry

from apps.chat import events
from base import public_door
from base.home.shown_modules import shell_icon


def chat():
    return apps.get_app_config("chat")


def test_chat_is_a_free_module_on_top_of_the_email_inbox():
    config = chat()
    assert isinstance(config, LiveAppConfig)
    assert config in module_configs()
    assert (config.name, config.kind, config.requires) == ("apps.chat", "app", ["email_inbox"])
    assert config.category is Category.PEOPLE
    assert config.premium is False
    assert config.icon == "ion:chatbubbles-outline"


def test_chat_has_the_store_metadata():
    config = chat()
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)
    assert config.verticals == []
    assert config.listed is True


def test_chat_comes_after_the_email_inbox_in_the_installed_apps():
    assert settings.INSTALLED_APPS.index("apps.chat") > settings.INSTALLED_APPS.index("apps.email_inbox")


def test_chat_gives_the_assistant_no_tool():
    # «El chat de Raúl» is a conversation of an inbox: a tool of the Chat app would make every such phrase about it.
    assert "chat" not in settings.LIVE_ASSISTANT_ASKS_REQUIRED
    assert [op.name for op in registry.values() if op.app_label == "chat" and op.ai] == []


def test_the_chat_page_is_a_public_page_of_its_own():
    assert chat().public_pages == {"chat": "chat.public"}
    assert public_door.pages()["chat"] == public_door.Entry("chat", "chat.public", 28 * 1024 * 1024)


def test_the_page_takes_the_files_of_a_message_in_base64():
    # 20 MB of files grow a third in base64, beside the message's own text.
    assert chat().public_body_bytes == 28 * 1024 * 1024


def test_only_the_owner_and_the_administrator_manage_the_chat():
    configs = [chat()]
    assert permissions_for_role(configs, "hub_owner") >= {"chat.manage", "chat.public"}
    assert permissions_for_role(configs, "hub_admin") >= {"chat.manage", "chat.public"}
    assert permissions_for_role(configs, "hub_manager") == frozenset()
    assert permissions_for_role(configs, "hub_employee") == frozenset()


def test_its_only_screen_is_the_settings():
    [entry] = chat().navigation
    assert (entry.path, entry.permission) == ("/chat/settings", "chat.manage")


def test_my_apps_and_the_launcher_show_the_chat_by_its_own_icon():
    # The shell paints a module with its first menu entry's icon: a gear would make the chat's tile read «Settings».
    assert shell_icon(chat()) == chat().icon == "ion:chatbubbles-outline"


def test_the_bell_says_when_the_chat_is_closed_to_customers():
    [counter] = chat().bell
    assert counter.operation == "chat.page.closed_count"
    assert (counter.route, counter.permission, counter.severity) == ("/chat/settings", "chat.manage", "warning")
    assert set(counter.refresh_on) == {
        events.SETTINGS_UPDATED,
        "email_inbox.account.disconnected",
    }
    assert str(counter.title % {"count": 1}) == "The chat is closed to your customers"


def test_an_export_of_the_business_leaves_the_chat_out():
    # The account it uses is bound to a mailbox outside the business's data, and its conversations are history.
    assert chat().blueprint_stays == {"Settings": "settings", "Conversation": "history"}
