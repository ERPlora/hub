"""What the assistant never does from the chat (``base.assistant.tools.NOT_FROM_CHAT``) and what its instructions say of
it (``base.assistant.not_from_chat``): the screen where the person does each one, linked."""

from types import SimpleNamespace

import pytest
from django.utils import translation
from live import assistant as shared
from live.meta import all_live_app_configs
from live.context import OperationContext
from live.operations import Hidden, get

from base.access import CREDENTIAL_SESSION_KEY
from base.assistant import not_from_chat
from base.assistant.tools import NOT_FROM_CHAT, is_tool
from base.platform_screens import SCREENS
from base.secret_operations import SECRET_OPERATIONS
from base.services.assistant import linkable_screens
from base.tenancy.tests.business import A
from base.tests.assistant_context import EMPLOYEE, ctx

EVERY_APP = {config.label: config for config in all_live_app_configs()}
EVERYTHING = frozenset({"*"})
PASSWORD = (
    "- [My account](https://erplora.test/dashboard/account), on erplora.com and on no screen of this business: the "
    "password the person signs in with, which is the one of their erplora.com account. Who does not remember it sets a "
    "new one with «Forgot your password?», where they sign in to erplora.com"
)
NO_LINK = (
    "- Their account on erplora.com, which this session has no link to, and no screen of this business: the password the "
    "person signs in with, which is the one of their erplora.com account. Who does not remember it sets a new one with "
    "«Forgot your password?», where they sign in to erplora.com. Write no address for it"
)
API_KEYS = "base.api_key.create, base.api_key.rotate, base.api_key.revoke"


@pytest.fixture(autouse=True)
def erplora(settings):
    settings.SAAS_URL = "https://erplora.test"


def entered(held, credential="account") -> OperationContext:
    """Who holds ``held`` in a session opened with ``credential``: their erplora.com account, or a PIN on a shared till."""
    return OperationContext(
        scope=A,
        actor=SimpleNamespace(get_username=lambda: "saas:42"),
        permissions=frozenset(held),
        language="en",
        request=SimpleNamespace(session={CREDENTIAL_SESSION_KEY: credential}, hub=object()),
    )


def said_to(who) -> str:
    return not_from_chat.said(who, linkable_screens(who, EVERY_APP))


def test_nothing_that_makes_changes_shows_or_deletes_a_secret_is_done_from_the_chat():
    assert set(SECRET_OPERATIONS) <= set(NOT_FROM_CHAT)


def test_none_is_a_tool_of_the_assistant():
    assert [name for name in NOT_FROM_CHAT if is_tool(get(name))] == []


def test_each_operation_with_a_secret_says_by_itself_that_it_is_no_tool():
    """Its own declaration, and not only the list, keeps it out: whatever offers the platform's tools without the list
    (``live.assistant``) does not offer it either. The new ones say why (``Hidden``)."""
    assert [name for name in SECRET_OPERATIONS if shared.is_tool(get(name))] == []
    decided = ["base.person.pin_remove", "base.api_key.revoke", "flow.secret.delete", "whatsapp_inbox.channel.connect"]
    assert [name for name in decided if get(name).ai_spec() not in (Hidden("secret"), Hidden("secret", "high"))] == []


def test_each_is_done_on_a_screen_the_assistant_links_for_whoever_may_do_it():
    screens = linkable_screens(ctx(EVERYTHING), EVERY_APP)
    assert {name: path for name, path in NOT_FROM_CHAT.items() if path not in screens} == {}


def test_the_instructions_link_each_screen_with_what_is_done_on_it():
    header, *lines, _password = said_to(ctx(EVERYTHING)).splitlines()
    assert header == not_from_chat.HEADER
    assert f"- [Employees › API keys](/employees#apikeys): {API_KEYS}" in lines
    assert "- [Settings › Data and backups](/settings#data): base.hub.reset, base.blueprint.export" in lines
    assert sorted(name for line in lines for name in line.split(": ", 1)[1].split(", ")) == sorted(NOT_FROM_CHAT)


def test_each_screen_goes_by_the_name_it_has_in_the_person_s_language():
    with translation.override("es"):
        tab = str(next(tab.label for tab in SCREENS if tab.path == "/employees#apikeys")).replace(" · ", " › ")
    assert f"- [{tab}](/employees#apikeys): {API_KEYS}" in said_to(ctx(EVERYTHING, language="es")).splitlines()


def test_only_what_the_person_may_do_on_a_screen_they_may_open():
    assert said_to(ctx(EMPLOYEE)).splitlines()[1:-1] == ["- [My profile](/profile): base.pin.set"]


@pytest.mark.parametrize("held", [EVERYTHING, EMPLOYEE])
def test_the_password_is_the_one_of_their_account_on_erplora_com_for_whoever_asks(held):
    header, *_, last = said_to(entered(held)).splitlines()
    assert last == PASSWORD
    assert "the password they sign in with" in header


@pytest.mark.parametrize("who", [entered(EMPLOYEE, "pin"), entered(EMPLOYEE, "badge"), ctx(EMPLOYEE)])
def test_whoever_did_not_enter_with_their_account_is_given_no_address_of_it(who):
    """The chat has no «Go to My account» for them, and an address it does not know is shown as one not to trust."""
    told = said_to(who)
    assert told.splitlines()[-1] == NO_LINK
    assert "http" not in told


def test_nothing_is_said_to_whoever_may_do_none():
    assert said_to(ctx(frozenset())) == ""
