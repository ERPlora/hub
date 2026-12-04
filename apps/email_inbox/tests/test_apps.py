"""The email inbox declares its module metadata, its menu, its permissions and what each role gets."""

from django.apps import apps
from django.conf import settings
from live.meta import Category, LiveAppConfig, Nav, module_configs, permissions_for_role

from base.tests.shell_icons import shell_icon_registry


def inbox():
    return apps.get_app_config("email_inbox")


def test_it_is_an_installed_live_app_that_requires_customers():
    config = inbox()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.email_inbox"
    assert config.label == "email_inbox"
    assert "apps.email_inbox" in settings.INSTALLED_APPS
    # A conversation is joined to its customer card by the address.
    assert config.requires == ["customer"]


def test_customers_comes_before_it_in_the_installed_apps():
    installed = list(settings.INSTALLED_APPS)
    assert installed.index("apps.customer") < installed.index("apps.email_inbox")


def test_it_is_a_free_module_of_the_organization_group_with_a_registered_icon():
    config = inbox()
    assert config.kind == "app"
    assert config in module_configs()
    assert config.category is Category.ORGANIZATION
    assert config.premium is False
    assert config.icon == "ion:mail-outline"
    assert "'mail-outline'" in shell_icon_registry()


def test_it_is_in_the_store_and_in_no_vertical():
    # Connecting a mailbox is a choice of the business: no kind of business gets it on at signup.
    config = inbox()
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)
    assert config.verticals == []
    assert config.listed is True


def test_permissions():
    assert list(inbox().permissions) == [
        "email_inbox.view",
        "email_inbox.reply",
        "email_inbox.assign",
        "email_inbox.configure",
    ]


def test_the_system_permission_is_held_by_no_role():
    # Reading the mailboxes, the deliveries and the reactions to Customers run as the system only.
    config = inbox()
    assert "email_inbox.receive" not in config.permissions
    for role in ("hub_owner", "hub_admin", "hub_manager", "hub_employee"):
        assert "email_inbox.receive" not in permissions_for_role([config], role)


def test_roles():
    config = inbox()
    everything = set(config.permissions)
    assert permissions_for_role([config], "hub_owner") == everything
    assert permissions_for_role([config], "hub_admin") == everything
    assert permissions_for_role([config], "hub_manager") == {
        "email_inbox.view",
        "email_inbox.reply",
        "email_inbox.assign",
    }
    assert permissions_for_role([config], "hub_employee") == {"email_inbox.view", "email_inbox.reply"}


def test_navigation_is_the_inbox_and_the_settings_with_registered_icons():
    entries = inbox().navigation
    assert all(isinstance(entry, Nav) for entry in entries)
    assert [(entry.id, str(entry.label), entry.path, entry.icon, entry.permission) for entry in entries] == [
        ("inbox", "Inbox", "/email_inbox/inbox", "ion:mail-outline", "email_inbox.view"),
        ("settings", "Settings", "/email_inbox/settings", "ion:settings-outline", "email_inbox.configure"),
    ]
    registry = shell_icon_registry()
    assert "'settings-outline'" in registry


def test_the_worker_reads_the_accounts_and_resumes_the_deliveries():
    # Both tasks are declared once: a second ``scheduled_tasks`` in the class would silently drop the first.
    assert [task["name"] for task in inbox().scheduled_tasks] == ["read_accounts", "resume_deliveries"]
