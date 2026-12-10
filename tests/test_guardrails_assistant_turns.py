"""Guardrail of the instructions of the assistant's turns, with the guard of its tool descriptions
(``tests/test_guardrails_assistant.py``).

The instructions of a turn are read the same way, with every text the chat adds to them in the turns that add it (hub#3394):
to «quiero gestionar reservas» with Reservations off, the text on the apps off said «offer to turn it on», and the model
wrote «¿Quieres que la active?» with no card, so the person spent another message on «sí» to see it.
"""

import pytest
from live import assistant as shared
from live.operations import get
from test_guardrails_assistant import stops_in_the_chat

from base import assistant
from base.models import Membership
from base.roles import OFF
from base.services.assistant import LAST_ROUND
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.assistant_context import owner_of_a
from base.tests.conftest import make_user
from base.tests.test_app_activation import set_rows
from base.tests.test_apps_not_on import BOOKING_ON, SALON, person
from base.tests.test_not_theirs import VOIDED, waiter
from base.tests.test_page_tools import PROPOSE
from base.tests.test_services_assistant import answered_rounds

__all__ = ["in_business_a", "make_user"]


#: What the person said in the case reported: Reservations, off, does it.
RESERVATIONS = {"role": "user", "content": "quiero gestionar reservas"}


def instructions(context, *messages: dict, **turn) -> str:
    """The instructions a turn gives the model for ``messages``, as the browser posts them with ``turn``."""
    op = get("base.assistant.turn")
    return op(context, op.input(messages=list(messages), **turn)).model_dump(mode="json")["instructions"]


def app_off(make_user, on: dict, role: str) -> str:
    set_rows(**on)
    context = owner_of_a(make_user) if role == Membership.Role.OWNER else person(make_user, role)
    return instructions(context, RESERVATIONS)


#: Turns that, between them, add every text the chat adds to the instructions, each with one text it adds.
TURNS = {
    "app-off": (lambda make: app_off(make, SALON, Membership.Role.OWNER), assistant.apps_not_on.TURN_ON),
    "app-off-sharing-its-name": (
        lambda make: app_off(make, BOOKING_ON, Membership.Role.OWNER), assistant.apps_not_on.ASK_WHICH
    ),
    "app-off-to-an-employee": (
        lambda make: app_off(make, SALON, Membership.Role.EMPLOYEE), assistant.apps_not_on.ASK_WHO_RUNS_IT
    ),
    "action-not-theirs": (
        lambda make: instructions(waiter(make, OFF), {"role": "user", "content": VOIDED}), assistant.not_theirs.HEADER
    ),
    "page-tools": (
        lambda make: instructions(owner_of_a(make), RESERVATIONS, page_tools=[PROPOSE]),
        assistant.page_tools.said([PROPOSE])[0],
    ),
    "setting-up": (lambda make: instructions(owner_of_a(make), RESERVATIONS, setup=True), "The person is setting up"),
    "last-round": (lambda make: instructions(owner_of_a(make), *answered_rounds(shared.MAX_ROUNDS)), LAST_ROUND),
}


@HUB_DB
@pytest.mark.parametrize("situation", TURNS)
def test_no_text_a_turn_adds_tells_the_model_to_ask_in_the_chat_before_a_card(make_user, situation):
    build, adds = TURNS[situation]
    text = build(make_user)
    assert adds in text  # the turn reaches the text it adds
    assert stops_in_the_chat(text) == []
