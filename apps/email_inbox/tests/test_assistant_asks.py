"""What layer 1 of the assistant's QA does not say of the email inbox: that a Spanish «cuenta de correo» is the inbox's
email account. Choosing who sees an account is no tool: a person does it in the inbox's Settings.

Every ask of every tool of email_inbox bringing its tool among the first ten, role by role, in both languages, is
``base/tests/test_assistant_asks.py``'s (email_inbox is listed in ``LIVE_ASSISTANT_ASKS_REQUIRED``).
"""

from live import assistant as shared

from apps.invoice.tests.conftest import catalog_of, in_hubs
from base.tests.test_assistant_asks import assert_its_words_name, by_group_test

__all__ = ["catalog_of"]

#: A request nobody wrote as an ask nor as a probe, the tool it brings among the first ten (``TOP``) and the word of the
#: inbox's group that does it. Without the group, «cuenta» is only a check of Sales and the email accounts are past the
#: tenth.
BY_GROUP = [
    ("email_inbox.account.list", "¿sigue conectada la cuenta de correo de info?", "cuenta de correo"),
    ("email_inbox.account.list", "¿hay cuentas de correo sin conectar?", "cuentas de correo"),
]


def test_the_hub_reads_cuenta_de_correo_as_the_inboxs_email_account():
    """The inbox's own words (its ``assistant_synonyms``): a «cuenta de correo» is what an English «account» is, the
    inbox's (``email_inbox.account``); without the Hub's groups, Spanish names none (positive control)."""
    account = shared.stem("account")
    assert_its_words_name(
        "email_inbox",
        [
            ("¿quién ve la cuenta de correo de reservas?", account),
            ("¿qué cuentas de correo tenemos?", account),
        ],
    )


test_a_request_in_spanish_brings_its_tool_among_the_first_ten_by_the_inboxs_group = in_hubs(by_group_test(BY_GROUP))

