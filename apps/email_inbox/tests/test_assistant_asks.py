"""What layer 1 of the assistant's QA does not say of the email inbox: that a Spanish «cuenta de correo» is the inbox's
email account, and that taking someone off an account brings the tool that chooses who sees it.

Every ask of every tool of email_inbox bringing its tool among the first ten, role by role, in both languages, is
``base/tests/test_assistant_asks.py``'s (email_inbox is listed in ``LIVE_ASSISTANT_ASKS_REQUIRED``).
"""

import pytest
from live import assistant as shared

from apps.email_inbox.tests.conftest import HUB_DB
from apps.invoice.tests.conftest import catalog_of, in_hubs
from base.models import Membership
from base.tests.test_assistant_asks import TOP, assert_its_words_name, assert_offered_with_room, by_group_test

__all__ = ["catalog_of"]

#: A request nobody wrote as an ask nor as a probe, the tool it brings among the first ten (``TOP``) and the word of the
#: inbox's group that does it. Without the group, «cuenta» is only a check of Sales and the email accounts are past the
#: tenth.
BY_GROUP = [
    ("email_inbox.account.list", "¿sigue conectada la cuenta de correo de info?", "cuenta de correo"),
    ("email_inbox.account.list", "¿cuántas cuentas de correo hay conectadas?", "cuentas de correo"),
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


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
@pytest.mark.parametrize("language", ["es", "en"])
@pytest.mark.parametrize(
    "phrase",
    ["quita a Marta de la cuenta de correo de reservas", "retira a Luis de la cuenta de correo de info"],
)
def test_taking_someone_off_an_email_account_brings_the_tool_that_chooses_who_sees_it(catalog_of, phrase, language):
    """Choosing who sees an account also takes people off it, which its name (``set_access``) does not say: «quita» and
    «retira» bring it among the first ten, ahead of the checks of Sales that «cuenta» and «pedidos» name."""
    tools = catalog_of(Membership.Role.OWNER, language)
    assert_offered_with_room(tools, "email_inbox.account.set_access", phrase, language, room=TOP)
