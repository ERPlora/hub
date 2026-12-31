"""Who acted without being a person (BASE-F114, FLOW-F21): the actors an app declares it passes on from event to event
(``carried_actors``), the one it signs a public page with (``public_actor``), the system and a recovery."""

import uuid

import pytest
from django.apps import apps

from base import actors, recovery

#: Someone of the business, as the outbox keeps who did it.
PERSON = "01a1cff9-afb1-777e-af7c-92eb9563d42d"
#: An actor of the platform's own declaration.
DECLARED = "base_run:"


@pytest.fixture(autouse=True)
def declared(monkeypatch):
    """The platform declares its ``base_run:`` actors carried, as an app does on its config."""
    monkeypatch.setattr(apps.get_app_config("base"), actors.CARRIED_ACTORS, [DECLARED], raising=False)


@pytest.mark.parametrize(
    "actor, carried",
    [
        pytest.param(f"{DECLARED}{uuid.uuid7()}", True, id="declared"),
        pytest.param(recovery.actor_of(uuid.uuid7()), True, id="a recovery"),
        pytest.param("system", False, id="the system"),
        pytest.param(PERSON, False, id="a person"),
        pytest.param("another_run:01a1cff9-afb1-777e-af7c-92ec1c30390e", False, id="undeclared"),
        pytest.param("base_runner:x", False, id="only the declared prefix"),
        pytest.param(f"shift {DECLARED}x", False, id="the prefix further in"),
    ],
)
def test_carried_says_which_actors_are_passed_on(actor, carried):
    assert actors.carried(actor) is carried


@pytest.mark.parametrize(
    "actor, by_platform",
    [
        pytest.param("", True, id="no one"),
        pytest.param("system", True, id="the system"),
        pytest.param(recovery.actor_of(uuid.uuid7()), True, id="a recovery"),
        pytest.param(f"{DECLARED}{uuid.uuid7()}", True, id="declared"),
        pytest.param("online booking", True, id="a customer on a public page"),
        pytest.param("Ana López", False, id="a person by name"),
        pytest.param(PERSON, False, id="a person by id"),
        pytest.param("API · Zapier", False, id="an API key"),
        pytest.param("another_run:01a1cff9-afb1-777e-af7c-92ec1c30390e", False, id="undeclared"),
        pytest.param("systems", False, id="only starts as the system"),
        pytest.param(actors.AGENT, False, id="the agent, who is named"),
    ],
)
def test_by_platform_says_which_actors_are_no_one_but_the_platform(actor, by_platform):
    assert actors.by_platform(actor) is by_platform


def test_a_declaration_the_check_refuses_passes_nothing_on(monkeypatch):
    """An empty prefix would pass on every actor, the system's and the business's people's: never used."""
    monkeypatch.setattr(apps.get_app_config("base"), actors.CARRIED_ACTORS, ["", DECLARED], raising=False)

    assert (actors.carried("system"), actors.carried(PERSON), actors.carried(f"{DECLARED}x")) == (False, False, False)


class TestTheDeclarationIsChecked:
    def errors(self) -> list[tuple[str, str]]:
        return [(error.id, str(error.obj.label)) for error in actors.check_carried_actors()]

    def test_what_every_app_declares_today_passes(self):
        assert self.errors() == []

    @pytest.mark.parametrize(
        "declared",
        [
            pytest.param([""], id="empty: every actor"),
            pytest.param(["system"], id="the system"),
            pytest.param(["base_run"], id="no colon at its end"),
            pytest.param(["customer_run:"], id="another app's"),
            pytest.param(["basement:"], id="a label that only starts the same"),
            pytest.param("base_run:", id="not a list"),
            pytest.param([7], id="not text"),
        ],
    )
    def test_an_app_declares_only_actors_of_its_own(self, monkeypatch, declared):
        monkeypatch.setattr(apps.get_app_config("base"), actors.CARRIED_ACTORS, declared, raising=False)

        assert self.errors() == [("base.E017", "base")]

    @pytest.mark.parametrize("declared", [["base:"], ["base_run:", "base_shift:"], []])
    def test_its_own_label_with_a_colon_or_an_underscore_passes(self, monkeypatch, declared):
        monkeypatch.setattr(apps.get_app_config("base"), actors.CARRIED_ACTORS, declared, raising=False)

        assert self.errors() == []
