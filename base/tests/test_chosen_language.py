"""The language a person chooses for themselves (BASE-F64) is the one the next request speaks, whichever door ran
``base.profile.preferences_set``: «My profile»'s selector, the assistant's card or the API. The answer of the request
that ran it leaves Django's language cookie, the one ``LocaleMiddleware`` reads; nothing else does.
"""

import json

import pytest
from django.conf import settings
from live.context import OperationContext
from live.operations import get

from base.permissions import VIEW_HOME
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.tests.fake_gateway import gateway
from base.tests.test_api_assistant import HOST, post

__all__ = ["gateway", "in_business_a"]

pytestmark = HUB_DB

COOKIE = settings.LANGUAGE_COOKIE_NAME
SET = "base__profile__preferences_set"
ASKED = {
    "en": "Switch the app back to English for me, just my own profile.",
    "es": "Ponme el programa en español, pero solo para mí.",
}


def preferences(language: str) -> str:
    """What the assistant sends when only the language is asked of it."""
    return json.dumps({"language": language})


def asked_for(language: str, *, said: str = "") -> dict:
    arguments = preferences(language)
    asked = {"role": "assistant", "content": "", "tool_calls": [
        {"id": "c1", "type": "function", "function": {"name": SET, "arguments": arguments}}
    ]}
    question = {"role": "user", "content": said or ASKED[language or "es"]}
    return {"messages": [question, asked], "pending": [{"call_id": "c1", "name": SET, "arguments": arguments}]}


def session_language(client) -> str:
    response = client.get("/api/me", **HOST)
    assert response.status_code == 200, response.content
    return response.json()["language"]


@pytest.fixture
def ana(client, make_user):
    user = make_user("ana", host=A.key, role="hub_manager")
    client.force_login(user)
    return user


def chosen(user) -> str:
    """The language kept in the profile of ``user``, read as «My profile» reads it."""
    profile = get("base.profile.get")
    return profile(as_the(user), profile.input()).language


def as_the(user) -> OperationContext:
    return OperationContext(scope=A, actor=user, permissions=frozenset({VIEW_HOME}), language="es")


def test_without_a_request_the_choice_is_kept_and_there_is_no_answer_to_leave_it_on(ana):
    choose = get("base.profile.preferences_set")
    assert choose(as_the(ana), choose.input.model_validate_json(preferences("en"))).language == "en"
    assert chosen(ana) == "en"


def test_preferences_the_screen_could_not_save_leave_no_language(client, ana):
    client.cookies[COOKIE] = "es"
    response = post(client, "/me/preferences", {"language": "fr", "theme_mode": "", "palette": ""})
    assert response.status_code == 422
    assert COOKIE not in response.cookies
    assert session_language(client) == "es"


@pytest.mark.parametrize("spoken", ["es", "en"])
def test_the_appearance_alone_leaves_the_language_the_person_speaks_here(client, ana, spoken):
    """Who enters with their account speaks its language, which may not be the business's (BASE-F51)."""
    client.cookies[COOKIE] = spoken
    response = post(client, "/me/preferences", {"theme_mode": "dark"})
    assert response.status_code == 200, response.content
    assert COOKIE not in response.cookies
    assert session_language(client) == spoken
