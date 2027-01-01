"""The WhatsApp inbox declares its module metadata, its menu, its permissions and what each role gets."""

import pytest
from django.apps import apps
from django.conf import settings
from django.utils import translation
from live.live_registry import live_registry
from live.operations import INTERNAL, Hidden
from live.meta import (
    BellCounter,
    Category,
    DeviceNotice,
    LiveAppConfig,
    Nav,
    module_configs,
    permissions_for_role,
)

from apps.whatsapp_inbox import events
from base.tenancy.tests.business import HUB_DB
from base.tests import help_videos
from base.tests.bell_counters import assert_counter_follows_its_events_and_shows_its_icon


def inbox():
    return apps.get_app_config("whatsapp_inbox")


def test_it_is_an_installed_live_app_that_requires_customers_and_the_agent():
    config = inbox()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.whatsapp_inbox"
    assert config.label == "whatsapp_inbox"
    assert "apps.whatsapp_inbox" in settings.INSTALLED_APPS
    # A conversation is joined to its customer card by phone (WORKBOOK F04), and the agent answers it (F20).
    assert config.requires == ["customer", "agent"]


def test_it_is_a_free_module_of_the_organization_group():
    config = inbox()
    assert config.kind == "app"
    assert config in module_configs()
    assert config.category is Category.ORGANIZATION
    assert config.premium is False
    # Registered in the shell (packages/ui shell/icons.ts); logo-whatsapp waits in UI-REQUESTS.md.
    assert config.icon == "ion:chatbubbles-outline"


def test_it_is_in_the_store_and_in_both_verticals():
    config = inbox()
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)
    assert config.verticals == ["hair_salon", "restaurant"]
    assert config.listed is True


def test_permissions():
    assert list(inbox().permissions) == [
        "whatsapp_inbox.view",
        "whatsapp_inbox.reply",
        "whatsapp_inbox.assign",
        "whatsapp_inbox.configure",
        "whatsapp_inbox.erase",
    ]


def test_the_system_permission_is_held_by_no_role():
    # Receiving, delivery statuses and the channel's state come from erplora.com through /internal:
    # only the system context (``*``) runs them, never a person, an API key or the assistant.
    config = inbox()
    assert "whatsapp_inbox.receive" not in config.permissions
    for role in ("hub_owner", "hub_admin", "hub_manager", "hub_employee"):
        assert "whatsapp_inbox.receive" not in permissions_for_role([config], role)


def test_roles():
    config = inbox()
    everything = set(config.permissions)
    assert permissions_for_role([config], "hub_owner") == everything
    assert permissions_for_role([config], "hub_admin") == everything
    assert permissions_for_role([config], "hub_manager") == {
        "whatsapp_inbox.view",
        "whatsapp_inbox.reply",
        "whatsapp_inbox.assign",
    }
    assert permissions_for_role([config], "hub_employee") == {
        "whatsapp_inbox.view",
        "whatsapp_inbox.reply",
    }


def test_navigation_is_the_inbox_and_the_settings_with_registered_icons():
    entries = inbox().navigation
    assert all(isinstance(entry, Nav) for entry in entries)
    # Every role sees both entries (a menu entry carries no permission); Settings answers «You do not
    # have permission» to whoever cannot configure (WORKBOOK «Estados de cada pantalla»).
    assert [
        (entry.id, str(entry.label), entry.path, entry.icon) for entry in entries
    ] == [
        ("inbox", "Inbox", "/whatsapp_inbox/inbox", "ion:chatbubbles-outline"),
        ("settings", "Settings", "/whatsapp_inbox/settings", "ion:settings-outline"),
    ]


HIGH_RISK = {
    "whatsapp_inbox.proposal.answer",
    "whatsapp_inbox.message.send",
    "whatsapp_inbox.message.retry",
    "whatsapp_inbox.conversation.set_status",
    "whatsapp_inbox.conversation.erase",
    "whatsapp_inbox.note.delete",
    "whatsapp_inbox.conversation.erase_for_customer",
    "whatsapp_inbox.template.create",
    "whatsapp_inbox.template.update",
    "whatsapp_inbox.template.delete",
    "whatsapp_inbox.channel.connect",
    "whatsapp_inbox.channel.disconnect",
}
NOT_FOR_API_KEYS = {
    "whatsapp_inbox.proposal.list",
    # Personal data of the team, an irreversible erasure, the business's own number and the system's doors.
    "whatsapp_inbox.agent.list",
    "whatsapp_inbox.channel.prepare",
    "whatsapp_inbox.channel.connect",
    "whatsapp_inbox.channel.disconnect",
    "whatsapp_inbox.conversation.erase",
    "whatsapp_inbox.message.receive",
    "whatsapp_inbox.message.update_status",
    "whatsapp_inbox.channel.sync",
    "whatsapp_inbox.conversation.claim_for_customer",
    "whatsapp_inbox.conversation.move_customer",
    "whatsapp_inbox.conversation.erase_for_customer",
    "whatsapp_inbox.conversation.release_customer",
    "whatsapp_inbox.message.claim_delivery",
    "whatsapp_inbox.message.record_delivery",
    "whatsapp_inbox.conversation.claim_erasure",
    "whatsapp_inbox.conversation.record_erasure",
    "whatsapp_inbox.delivery.resume",
    "whatsapp_inbox.delivery.next_resume",
    "whatsapp_inbox.template.claim_submit",
    "whatsapp_inbox.template.record_submit",
    "whatsapp_inbox.template.claim_delete",
    "whatsapp_inbox.template.record_delete",
    "whatsapp_inbox.agent_turn.hear",
    "whatsapp_inbox.agent_turn.claim",
    "whatsapp_inbox.agent_turn.round",
    "whatsapp_inbox.agent_turn.finish",
    "whatsapp_inbox.agent_turn.resume",
    "whatsapp_inbox.agent_turn.next_resume",
    "whatsapp_inbox.proposal.expire_due",
    "whatsapp_inbox.proposal.next_expiry",
    "whatsapp_inbox.proposal.answer",
}
#: What names a note or a template on the card of a write (hub#571): only the card reads them, the model finds those
#: records in their lists; no tool, no door of the API.
CARD_ONLY = {"whatsapp_inbox.note.get", "whatsapp_inbox.proposal.get", "whatsapp_inbox.template.get"}
#: What only the Home's health row reads (BASE-F02): whatsapp_inbox.channel.get already tells the assistant and the API.
HOME_ONLY = {"whatsapp_inbox.channel.health"}
#: What a write reads to check, before its card, the conversation, the person or the customer card a person said by
#: words (hub#3364): only the card and that check read them; no tool, no door of the API.
CHECK_ONLY = {
    "whatsapp_inbox.conversation.find",
    "whatsapp_inbox.conversation.assignee",
    "whatsapp_inbox.conversation.customer",
}
#: What only the bell and the device's notices read (WHATSAPP_INBOX-F07): what somebody else assigned to a person, whose
#: list the assistant and the API already have with «Assigned to: Me».
NOTICE_ONLY = {"whatsapp_inbox.conversation.count_assigned", "whatsapp_inbox.conversation.assigned_notices"}
#: What only the link of a template open in its window over Settings reads (WHATSAPP_INBOX-F30): its row of the list by
#: its id, over the session's route; the assistant and the API keys already have the templates in their list.
LINK_ONLY = {"whatsapp_inbox.template.detail"}
#: What only the agent's answers use (WHATSAPP_INBOX-F41, F43): a person writes with whatsapp_inbox.message.send.
REPLY_ONLY = {
    "whatsapp_inbox.message.auto_reply", "whatsapp_inbox.conversation.flag_unanswered", "whatsapp_inbox.public_info.get",
}

#: Connecting and disconnecting the business's number: a person does it in Settings, never the assistant.
THE_NUMBER = {"whatsapp_inbox.channel.connect", "whatsapp_inbox.channel.disconnect"}


def test_every_operation_is_described_for_the_assistant_and_says_its_risk():
    # The assistant uses the app by voice and text with the user's own session: it sees every
    # operation; sending, closing and erasing are high risk (it asks before).
    from live.operations import registry

    ops = {name: op for name, op in registry.items() if name.startswith("whatsapp_inbox.")}
    # FLOW-F31 added message.notify, the narrow send an automation may be granted; WHATSAPP_INBOX-F09 the bell's count
    # and the device's notices; WHATSAPP_INBOX-F29 template_sample.upload, the file of a header; WHATSAPP_INBOX-F20 and
    # F21 message.get and conversation.flag, what the automatic answers read and mark; template_sample.detail, the read
    # the assistant's card names a header's file by; note.get, template.get and proposal.get, what it names a note, a
    # template and a cancellation by (hub#571); channel.health, the number's state in the Home's health row; delivery.next_resume, when the worker's
    # resume has something to do; conversation.find, .assignee and .customer, what a write checks the words said with;
    # WHATSAPP_INBOX-F07 the bell's count and the device's notices of what somebody else assigned to a person;
    # WHATSAPP_INBOX-F30 template.detail, what the link of a template open in its window reads; WHATSAPP_INBOX-F40 the
    # inbox's settings, read and changed; WHATSAPP_INBOX-F41 message.auto_reply and conversation.resume_auto_reply and
    # .flag_unanswered, the automatic reply and its pause; WHATSAPP_INBOX-F43 public_info.get, what the automatic replies
    # read of the business; WHATSAPP_INBOX-F20 agent_turn.*, the agent's turn in a conversation, and WHATSAPP_INBOX-F22
    # proposal.*, what it leaves waiting for the yes of the team.
    assert len(ops) == 75
    for name, op in ops.items():
        if name in CARD_ONLY | HOME_ONLY | CHECK_ONLY | NOTICE_ONLY | LINK_ONLY | REPLY_ONLY:
            assert op.ai is INTERNAL and op.expose_api is False, name
            continue
        if name in THE_NUMBER:
            assert op.ai == Hidden(reason="secret", risk="high"), name
            assert op.expose_api is (name not in NOT_FOR_API_KEYS), name
            continue
        assert isinstance(op.ai, dict) and len(str(op.ai.get("description", ""))) > 20, name
        if op.kind == "command":
            assert op.ai.get("risk") == ("high" if name in HIGH_RISK else "normal"), name
        else:
            assert "risk" not in op.ai, name
        assert op.expose_api is (name not in NOT_FOR_API_KEYS), name


def test_the_worker_resumes_what_was_left_for_erplora():
    # The worker claims, with SKIP LOCKED, the messages and erasures whose delivery after the COMMIT never ended
    # (WORKBOOK «Contrato con el SaaS»), only when one is left on its way and at most every 5 minutes.
    assert inbox().scheduled_tasks == [
        {
            "name": "resume_deliveries",
            "operation": "whatsapp_inbox.delivery.resume",
            "cron": "*/5 * * * *",
            "catch_up": "collapse",
            "pending": "whatsapp_inbox.delivery.next_resume",
        },
        {
            "name": "resume_agent_turns",
            "operation": "whatsapp_inbox.agent_turn.resume",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "whatsapp_inbox.agent_turn.next_resume",
        },
        {
            "name": "expire_proposals",
            "operation": "whatsapp_inbox.proposal.expire_due",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "whatsapp_inbox.proposal.next_expiry",
        },
    ]


# ── The Home's hooks and the device's notices ────────────────────────────────────────────────────────────────

#: What changes whether a conversation waits for an answer (open, its last message the customer's, not erased): a
#: message arrives (the customer's, or the echo of one sent from the business's phone), one is sent from the Hub, its
#: status changes (open, pending, closed), a change waits for the team's yes or stops waiting, or it is erased. Never a read, an assignment, a note nor a card joined.
AWAITING = [
    events.MESSAGE_RECEIVED,
    events.MESSAGE_SENT,
    events.STATUS_CHANGED,
    events.FLAGGED,
    events.ERASED,
    events.PROPOSAL_ASKED,
    events.PROPOSAL_CLOSED,
]


def by_key(declared, key: str):
    [found] = [item for item in declared if item.key == key]
    return found


def test_the_bell_counts_the_customers_waiting_for_an_answer():
    """WHATSAPP_INBOX-F09: «WhatsApp customers waiting for an answer», on what the inbox calls waiting for an answer,
    leading to the inbox; whoever may read the inbox sees it."""
    assert [counter.key for counter in inbox().bell] == ["awaiting_reply", "assigned_to_me"]
    counter = by_key(inbox().bell, "awaiting_reply")
    assert isinstance(counter, BellCounter)
    assert (
        counter.key,
        counter.operation,
        dict(counter.params),
        counter.route,
        str(counter.label),
        counter.icon,
        counter.permission,
    ) == (
        "awaiting_reply",
        "whatsapp_inbox.conversation.count_awaiting_reply",
        {},
        "/whatsapp_inbox/inbox?awaiting_reply=true",
        "WhatsApp customers waiting for an answer",
        "ion:chatbubbles-outline",
        "whatsapp_inbox.view",
    )
    assert list(counter.refresh_on) == AWAITING
    assert_counter_follows_its_events_and_shows_its_icon(counter, events.ALL)


def test_the_counter_says_the_old_words_in_spanish():
    with translation.override("es"):
        assert str(by_key(inbox().bell, "awaiting_reply").label) == "Clientes de WhatsApp esperando respuesta"


def test_the_bell_counts_what_somebody_else_assigned_to_the_person():
    """WHATSAPP_INBOX-F07: the conversations somebody else assigned to the person that wait for an answer, leading to the
    inbox filtered by «Assigned to: Me»; it goes away on its own as they are answered or pass to somebody else."""
    counter = by_key(inbox().bell, "assigned_to_me")
    assert (counter.operation, dict(counter.params), counter.route, counter.icon, counter.permission, counter.severity) == (
        "whatsapp_inbox.conversation.count_assigned",
        {},
        "/whatsapp_inbox/inbox?assigned=me&awaiting_reply=true",
        "ion:person-add-outline",
        "whatsapp_inbox.view",
        "info",
    )
    assert list(counter.refresh_on) == [*AWAITING, events.ASSIGNED]
    assert_counter_follows_its_events_and_shows_its_icon(counter, events.ALL)
    with translation.override("es"):
        assert str(counter.label) == "Conversaciones de WhatsApp asignadas a ti esperando respuesta"
        assert counter.title % {"count": 1} == "1 conversación de WhatsApp asignada a ti esperando respuesta"
        assert counter.title % {"count": 2} == "2 conversaciones de WhatsApp asignadas a ti esperando respuesta"
        assert str(counter.body) == "Quien escribió espera tu respuesta."
        assert str(counter.action_label) == "Ver mis conversaciones"


def test_it_tells_the_device_of_each_customer_left_waiting():
    """The installed app tells the device, with a system notice, of each message of a customer that is left waiting for
    an answer: «WhatsApp · {display_name}» with what the customer wrote; a tap opens that conversation in the inbox.
    Refreshed by a message arriving and by a conversation opened again."""
    assert [notice.key for notice in inbox().notices] == ["awaiting_reply", "assigned"]
    notice = by_key(inbox().notices, "awaiting_reply")
    assert isinstance(notice, DeviceNotice)
    assert (notice.key, notice.operation, list(notice.when), dict(notice.params)) == (
        "awaiting_reply",
        "whatsapp_inbox.conversation.notices",
        [],
        {},
    )
    assert [str(text) for text in notice.title] == [
        "WhatsApp · {display_name}",
        "WhatsApp customer waiting for an answer",
    ]
    assert [str(text) for text in notice.body] == ["{last_message_preview}"]
    assert notice.route == "/whatsapp_inbox/inbox?conversation={id}"
    assert notice.permission == "whatsapp_inbox.view"
    assert list(notice.refresh_on) == [events.MESSAGE_RECEIVED, events.STATUS_CHANGED]
    assert live_registry.is_subscribable(notice.operation)
    assert set(notice.refresh_on) <= set(live_registry.subscribable[notice.operation])


def test_the_notice_falls_back_to_the_old_words_in_spanish():
    with translation.override("es"):
        assert str(by_key(inbox().notices, "awaiting_reply").title[1]) == "Cliente de WhatsApp esperando respuesta"


def test_it_tells_the_device_of_each_conversation_somebody_else_assigned_to_the_person():
    """WHATSAPP_INBOX-F07: «WhatsApp conversation assigned to you», with who and the last thing the customer wrote; a tap
    opens that conversation. Refreshed by an assignment."""
    notice = by_key(inbox().notices, "assigned")
    assert (notice.operation, list(notice.when), dict(notice.params)) == ("whatsapp_inbox.conversation.assigned_notices", [], {})
    assert [str(text) for text in notice.body] == ["{display_name}", "{last_message_preview}"]
    assert notice.route == "/whatsapp_inbox/inbox?conversation={id}"
    assert notice.permission == "whatsapp_inbox.view"
    assert list(notice.refresh_on) == [events.ASSIGNED]
    assert live_registry.is_subscribable(notice.operation)
    assert set(notice.refresh_on) <= set(live_registry.subscribable[notice.operation])
    with translation.override("es"):
        assert [str(text) for text in notice.title] == ["Conversación de WhatsApp asignada a ti"]


def test_the_inbox_has_no_setup_steps_nor_panels():
    assert (inbox().setup, inbox().widgets) == ([], [])


def test_its_help_window_plays_the_app_s_tour_in_spanish_and_in_english():
    assert inbox().help.videos == {"es": "wuOthkVm7hI", "en": "Dh707J4Xc30"}


#: The short video of each task, with the flows it shows: its Spanish and its English one.
TASK_VIDEOS = [
    (("WHATSAPP_INBOX-F16",), "bdZh9fc-kM8", "mEqjI-FsgX8"),
    (("WHATSAPP_INBOX-F14", "WHATSAPP_INBOX-F17"), "9xHCJhfuBSQ", "HKld-uf0njI"),
]


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_each_task_of_the_help_window_shows_its_short_videos_in_the_person_s_language(language):
    assert help_videos.shown("whatsapp_inbox", language) == help_videos.by_task(TASK_VIDEOS, language)
