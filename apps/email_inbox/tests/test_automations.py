"""What Automations offers of the email inbox: the reads and the changes a step may run with nobody in front, never what
only the inbox's own pieces use (where a file of an email is, the addresses the business's mail sends from) nor what
needs a person (connecting, sending, disconnecting)."""

from apps.email_inbox.tests.conftest import HUB_DB, A
from apps.flow.queries import catalog

pytestmark = HUB_DB

OFFERED = {
    "email_inbox.account.count_rejected",
    "email_inbox.account.count_signed_out",
    "email_inbox.account.get",
    "email_inbox.account.list",
    "email_inbox.account.refresh",
    "email_inbox.account.set_access",
    "email_inbox.agent.list",
    "email_inbox.conversation.assign",
    "email_inbox.conversation.assigned_notices",
    "email_inbox.conversation.assignee",
    "email_inbox.conversation.count_assigned",
    "email_inbox.conversation.count_awaiting_reply",
    "email_inbox.conversation.customer",
    "email_inbox.conversation.detail",
    "email_inbox.conversation.link_customer",
    "email_inbox.conversation.list",
    "email_inbox.conversation.mark_read",
    "email_inbox.conversation.move",
    "email_inbox.conversation.notices",
    "email_inbox.conversation.set_status",
    "email_inbox.draft.count_failed",
    "email_inbox.draft.failed_notices",
    "email_inbox.draft.list",
    "email_inbox.message.find",
    "email_inbox.message.find_movable",
    "email_inbox.message.get",
    "email_inbox.message.list",
    "email_inbox.message.move_back",
    "email_inbox.message.move_to_new",
    "email_inbox.note.add",
    "email_inbox.note.get",
    "email_inbox.note.list",
}


def test_automations_offer_the_inboxs_reads_and_changes_but_its_inner_pieces():
    assert {name for name in catalog.catalog_operations(A) if name.startswith("email_inbox.")} == OFFERED
