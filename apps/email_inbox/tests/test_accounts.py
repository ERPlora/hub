"""The models of a connected account: its keys and defaults, the database guards (one connection per address whatever
its case, one account for the chat, one access row per person, one rule per sender, one state per folder) and what
disconnecting removes with it."""

from apps.email_inbox.models import (
    Account,
    AccountAccess,
    Conversation,
    Folder,
    Message,
    Note,
    OutgoingFile,
    SenderRule,
    View,
)
from apps.email_inbox.tests.conftest import HUB_DB, make_account, make_conversation, make_message, violates
from base.models import HubUser

pytestmark = HUB_DB


def person(username: str = "saas:1", name: str = "Marta") -> HubUser:
    return HubUser.objects.create(username=username, name=name)


def test_keys_are_uuid7():
    account = make_account()
    access = AccountAccess.objects.create(account=account, person=person())
    folder = Folder.objects.create(account=account, role=Folder.Role.INBOX, name="INBOX")
    rule = SenderRule.objects.create(account=account, sender="news@shop.example", view=View.OTHER)
    assert {row.pk.version for row in (account, access, folder, rule)} == {7}


def test_a_new_account_reads_its_last_30_days_first():
    account = Account.objects.create(
        address="info@salon.example",
        imap_host="imap.salon.example",
        imap_port=993,
        imap_security="ssl",
        imap_username="info@salon.example",
        smtp_host="smtp.salon.example",
        smtp_port=587,
        smtp_security="starttls",
        smtp_username="info@salon.example",
        password_token="sealed",
    )
    assert (account.status, account.is_gmail, account.is_chat, account.synced_at, account.connected_by) == (
        "importing",
        False,
        False,
        None,
        None,
    )
    assert account.connected_at is not None


def test_an_address_is_connected_once_whatever_its_case():
    make_account("citas@salon.example")
    assert violates("email_inbox_account_address_unique", lambda: make_account("Citas@Salon.example"))


def test_one_account_at_most_is_the_chat_s():
    make_account("citas@salon.example", is_chat=True)
    make_account("info@salon.example")
    assert violates("email_inbox_account_one_chat", lambda: make_account("pedidos@salon.example", is_chat=True))


def test_the_chat_s_account_goes_first_then_the_order_they_were_connected():
    first = make_account("info@salon.example")
    second = make_account("pedidos@salon.example")
    chat = make_account("citas@salon.example", is_chat=True)
    assert list(Account.objects.all()) == [chat, first, second]


def test_one_access_row_per_person_and_account():
    account, marta = make_account(), person()
    AccountAccess.objects.create(account=account, person=marta)
    assert violates(
        "email_inbox_access_unique", lambda: AccountAccess.objects.create(account=account, person=marta)
    )


def test_one_rule_per_sender_and_account():
    account = make_account()
    SenderRule.objects.create(account=account, sender="news@shop.example", view=View.OTHER)
    assert violates(
        "email_inbox_sender_rule_unique",
        lambda: SenderRule.objects.create(account=account, sender="news@shop.example", view=View.IMPORTANT),
    )
    other = make_account("info@salon.example")
    SenderRule.objects.create(account=other, sender="news@shop.example", view=View.IMPORTANT)


def test_one_state_per_folder_role_and_account():
    account = make_account()
    Folder.objects.create(account=account, role=Folder.Role.SENT, name="Sent")
    assert violates(
        "email_inbox_folder_role_unique",
        lambda: Folder.objects.create(account=account, role=Folder.Role.SENT, name="Enviados"),
    )


def test_an_account_is_named_by_its_address_never_its_password():
    account = make_account("citas@salon.example", password_token="gAAAA-secret")
    assert str(account) == "citas@salon.example"
    assert "gAAAA" not in repr(account)


def test_disconnecting_removes_everything_the_hub_kept_of_the_account():
    account = make_account(people=(person(),))
    Folder.objects.create(account=account, role=Folder.Role.INBOX, name="INBOX")
    SenderRule.objects.create(account=account, sender="news@shop.example", view=View.OTHER)
    conversation = make_conversation(account)
    message = make_message(conversation)
    Note.objects.create(conversation=conversation, text="Llamarla mañana")
    OutgoingFile.objects.create(account=account, message=message, name="pedido.pdf", content_type="application/pdf",
                                size=3, content=b"pdf")
    kept = make_conversation(make_account("info@salon.example"))

    account.delete()

    assert list(Conversation.objects.all()) == [kept]
    assert not any(
        model.objects.exists() for model in (Folder, SenderRule, Message, Note, OutgoingFile, AccountAccess)
    )
