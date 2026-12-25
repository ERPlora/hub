"""The email inbox declares its module metadata, its menu, its permissions and what each role gets, and what its bell
and the device's notices tell."""

from django.apps import apps
from django.conf import settings
from django.utils import translation
from live.live_registry import live_registry
from live.meta import BellCounter, Category, DeviceNotice, LiveAppConfig, Nav, module_configs, permissions_for_role

from apps.email_inbox import events
from base.tests.bell_counters import assert_counter_follows_its_events_and_shows_its_icon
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


def test_the_worker_reads_the_accounts_resumes_the_deliveries_and_sends_the_drafts_due():
    # Every task is declared once: a second ``scheduled_tasks`` in the class would silently drop the first.
    tasks = {task["name"]: task for task in inbox().scheduled_tasks}
    assert list(tasks) == ["read_accounts", "resume_deliveries", "send_drafts"]
    # Every minute, and only when a draft is on its way: a sent one leaves within a minute if its screen was closed.
    assert tasks["send_drafts"] == {
        "name": "send_drafts",
        "operation": "email_inbox.draft.send_due",
        "cron": "* * * * *",
        "catch_up": "collapse",
        "pending": "email_inbox.draft.next_due",
    }


def by_key(declared, key: str):
    [found] = [item for item in declared if item.key == key]
    return found


#: What changes whether a conversation of «Important» the person reaches waits for an answer: an email in or out, its
#: status, a move between «Important» and «Other», its erasure, and what the person reaches of the accounts.
AWAITING = [
    events.MESSAGE_RECEIVED,
    events.MESSAGE_SENT,
    events.MESSAGE_FAILED,
    events.MESSAGE_MOVED,
    events.STATUS_CHANGED,
    events.MOVED,
    events.ERASED,
    events.ACCOUNT_CONNECTED,
    events.ACCOUNT_ACCESS_CHANGED,
    events.ACCOUNT_DISCONNECTED,
    events.ACCOUNT_SYNCED,
]


def test_the_bell_counts_the_customer_emails_waiting_for_an_answer():
    """EMAIL_INBOX-F05: «Customer emails waiting for an answer», of «Important» and the accounts one sees, leading to the
    inbox with «Answer the customers»; whoever may read the inbox sees it."""
    assert [counter.key for counter in inbox().bell] == [
        "password_rejected",
        "microsoft_signed_out",
        "awaiting_reply",
        "assigned_to_me",
        "scheduled_failed",
    ]
    counter = by_key(inbox().bell, "awaiting_reply")
    assert isinstance(counter, BellCounter)
    assert (counter.operation, dict(counter.params), counter.route, counter.icon, counter.permission, counter.severity) == (
        "email_inbox.conversation.count_awaiting_reply",
        {},
        "/email_inbox/inbox?awaiting_reply=true",
        "ion:mail-unread-outline",
        "email_inbox.view",
        "warning",
    )
    assert list(counter.refresh_on) == AWAITING
    assert_counter_follows_its_events_and_shows_its_icon(counter, events.ALL)
    with translation.override("es"):
        assert str(counter.label) == "Correos de clientes esperando respuesta"
        assert counter.title % {"count": 1} == "1 correo de un cliente esperando respuesta"
        assert counter.title % {"count": 3} == "3 correos de clientes esperando respuesta"
        assert str(counter.body) == "Quien escribió espera una respuesta del equipo."
        assert str(counter.action_label) == "Contestar a los clientes"


def test_the_bell_counts_what_somebody_else_assigned_to_the_person():
    """EMAIL_INBOX-F15: the conversations somebody else assigned to the person that wait for an answer, leading to the
    inbox filtered by «Assigned to: Me»; it goes away on its own as they are answered or pass to somebody else."""
    counter = by_key(inbox().bell, "assigned_to_me")
    assert (counter.operation, dict(counter.params), counter.route, counter.icon, counter.permission, counter.severity) == (
        "email_inbox.conversation.count_assigned",
        {},
        "/email_inbox/inbox?assigned=me&awaiting_reply=true",
        "ion:person-add-outline",
        "email_inbox.view",
        "info",
    )
    assert list(counter.refresh_on) == [*AWAITING, events.ASSIGNED]
    assert_counter_follows_its_events_and_shows_its_icon(counter, events.ALL)
    with translation.override("es"):
        assert str(counter.label) == "Conversaciones asignadas a ti esperando respuesta"
        assert counter.title % {"count": 1} == "1 conversación asignada a ti esperando respuesta"
        assert counter.title % {"count": 2} == "2 conversaciones asignadas a ti esperando respuesta"
        assert str(counter.body) == "Quien escribió espera tu respuesta."
        assert str(counter.action_label) == "Ver mis conversaciones"


def test_it_tells_the_device_of_each_customer_email_left_waiting():
    """EMAIL_INBOX-F05: «Email · {display_name}» with the subject; a tap opens that conversation. Refreshed by an email
    arriving, a conversation opened again or moved to «Important»."""
    assert [notice.key for notice in inbox().notices] == ["awaiting_reply", "assigned", "scheduled_failed"]
    notice = by_key(inbox().notices, "awaiting_reply")
    assert isinstance(notice, DeviceNotice)
    assert (notice.operation, list(notice.when), dict(notice.params)) == ("email_inbox.conversation.notices", [], {})
    assert [str(text) for text in notice.body] == ["{subject}"]
    assert (notice.route, notice.permission) == ("/email_inbox/inbox?conversation={id}", "email_inbox.view")
    assert list(notice.refresh_on) == [events.MESSAGE_RECEIVED, events.STATUS_CHANGED, events.MOVED]
    assert set(notice.refresh_on) <= set(live_registry.subscribable[notice.operation])
    with translation.override("es"):
        assert [str(text) for text in notice.title] == ["Correo · {display_name}", "Correo de un cliente esperando respuesta"]


def test_it_tells_the_device_of_each_conversation_somebody_else_assigned_to_the_person():
    """EMAIL_INBOX-F15: «Conversation assigned to you», with the contact and the subject; a tap opens it."""
    notice = by_key(inbox().notices, "assigned")
    assert (notice.operation, list(notice.when), dict(notice.params)) == ("email_inbox.conversation.assigned_notices", [], {})
    assert [str(text) for text in notice.body] == ["{display_name}", "{subject}"]
    assert (notice.route, notice.permission) == ("/email_inbox/inbox?conversation={id}", "email_inbox.view")
    assert list(notice.refresh_on) == [events.ASSIGNED]
    assert set(notice.refresh_on) <= set(live_registry.subscribable[notice.operation])
    with translation.override("es"):
        assert [str(text) for text in notice.title] == ["Conversación asignada a ti"]


def test_whoever_scheduled_an_email_that_was_not_sent_is_told_on_the_bell_and_the_device():
    """EMAIL_INBOX-F30: «1 scheduled email was not sent», leading to «Scheduled»; on the device, with whom it was for and
    why, a tap opening that email."""
    counter = by_key(inbox().bell, "scheduled_failed")
    assert (counter.operation, counter.route, counter.icon, counter.permission, counter.severity) == (
        "email_inbox.draft.count_failed",
        "/email_inbox/inbox?folder=scheduled",
        "ion:time-outline",
        "email_inbox.reply",
        "danger",
    )
    assert_counter_follows_its_events_and_shows_its_icon(counter, events.ALL)
    notice = by_key(inbox().notices, "scheduled_failed")
    assert [str(text) for text in notice.body] == ["{display_name}", "{reason}"]
    assert (notice.route, notice.permission) == ("/email_inbox/inbox?{opens}", "email_inbox.reply")
    assert list(notice.refresh_on) == [events.DRAFT_FAILED]
    assert set(notice.refresh_on) <= set(live_registry.subscribable[notice.operation])
    with translation.override("es"):
        assert [str(text) for text in notice.title] == ["Un correo programado no se ha enviado"]
        assert counter.title % {"count": 1} == "1 correo programado no se ha enviado"
        assert counter.title % {"count": 2} == "2 correos programados no se han enviado"
        assert counter.body % {"count": 1} == (
            "Se queda en «Programados» hasta que lo vuelvas a enviar o le cambies la hora."
        )
        assert counter.body % {"count": 2} == (
            "Se quedan en «Programados» hasta que los vuelvas a enviar o les cambies la hora."
        )
        assert counter.action_label % {"count": 1} == "Ver el correo"
        assert counter.action_label % {"count": 2} == "Ver los correos"


def test_the_bell_explains_one_account_that_stopped_working_and_several():
    """EMAIL_INBOX-F03: under «2 email accounts…» the sentence speaks of both, never of one."""
    password, microsoft = (by_key(inbox().bell, key) for key in ("password_rejected", "microsoft_signed_out"))
    with translation.override("es"):
        assert password.body % {"count": 1} == "Hasta que se corrija no llega su correo ni sale nada desde ella."
        assert password.body % {"count": 2} == "Hasta que se corrijan no llega su correo ni sale nada desde ellas."
        assert microsoft.body % {"count": 1} == (
            "Hasta que se vuelva a iniciar sesión, no llega su correo ni sale nada desde ella."
        )
        assert microsoft.body % {"count": 2} == (
            "Hasta que se vuelva a iniciar sesión, no llega su correo ni sale nada desde ellas."
        )
