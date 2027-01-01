"""What a person says of Redsys's settings in words of their own, neither an ask nor a probe of layer 2: it brings the
read of them among the first ten, and never a tool that changes them or keeps the key: a person does that in Settings.

Every ask of every tool of redsys bringing its tool among the first ten is ``base/tests/test_assistant_asks.py``'s.
"""

import pytest

from base import assistant
from base.models import Membership
from base.tests.test_assistant_asks import (
    HUB_DB,
    TOP,
    assert_its_words_name,
    assert_own_words,
    in_business_a,
    members,
    offered_to,
)

__all__ = ["in_business_a"]

OWN_WORDS = [
    ("es", "redsys.settings.get", "¿tengo bien puestos los datos de Redsys para cobrar?"),
    ("es", "redsys.settings.get", "¿qué terminal tenemos puesto en el TPV virtual?"),
    ("en", "redsys.settings.get", "are the Redsys details complete?"),
    ("en", "redsys.settings.get", "which merchant code has the virtual POS got?"),
]


def test_the_bank_s_online_terminal_said_by_what_people_call_it_names_redsys():
    assert_its_words_name(
        "redsys",
        [
            ("¿qué terminal tenemos puesto en el TPV virtual?", "redsy"),
            ("cambia el código de comercio del tpv virtual", "redsy"),
            ("which merchant code has the virtual POS got?", "redsy"),
            ("show the online terminal settings", "redsy"),
        ],
    )


@pytest.fixture
def owners_tools(in_business_a, make_user):
    of = members(make_user, "redsys")
    return lambda language: assistant.tools.catalog(of(Membership.Role.OWNER, language))


@HUB_DB
@pytest.mark.parametrize(("language", "name", "phrase"), OWN_WORDS)
def test_the_settings_in_a_persons_words_bring_their_read_and_never_a_change(owners_tools, language, name, phrase):
    tools = owners_tools(language)
    assert_own_words(tools, name, phrase, language)
    first = offered_to(tools, phrase, language)
    assert name in first[:TOP], first[:TOP]
    assert {"redsys.settings.update", "redsys.settings.set_key"}.isdisjoint(tools)
