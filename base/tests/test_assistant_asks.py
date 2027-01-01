"""What the tests of a chat turn's tools rank a person's words with, as the turn ranks them
(``base.assistant.relevance.ranking``), and which tools each role holds."""

import json
import re
import unicodedata
from collections.abc import Callable, Iterable
from pathlib import Path

import pytest
from django.apps import apps
from django.conf import settings
from live import assistant as shared
from live.context import OperationContext
from live.operations import Operation, registry

from base import approvals, assistant
from base.models import Membership
from base.permissions import access_for
from base.tenancy.tests.business import HUB_DB, A, in_business_a

__all__ = ["in_business_a"]

#: How far down the tools a turn offers a phrase may bring its own: ``ALWAYS`` takes the first places.
TOP = 10
ROLES = tuple(Membership.Role)
#: A real write of ``base`` per role, and whether the role holds it: who runs the business turns apps on and off and
#: deletes files; a manager and an employee do neither (``base.administer_hub``, ``base.delete_files``), while every
#: role keeps its own profile (``base.view_home``): their catalogue is not merely empty.
WITNESSES = {
    "base.app.enable": {Membership.Role.OWNER, Membership.Role.ADMIN},
    "base.file.delete": {Membership.Role.OWNER, Membership.Role.ADMIN},
    "base.profile.update": set(ROLES),
}


def members(make_user, prefix: str) -> Callable[[str, str], OperationContext]:
    """``of(role, language)``: the context of a member of business A with ``role``, who asks in ``language``."""
    users = {}

    def of(role: str, language: str) -> OperationContext:
        if role not in users:  # one person per role, whatever the language they ask in
            users[role] = make_user(f"{prefix}-{role}", host=A.key, role=role)
        user = users[role]
        return OperationContext(scope=A, actor=user, permissions=access_for(user, A), language=language)

    return of


@pytest.fixture
def context_of(make_user):
    return members(make_user, "qa")


#: The probes of layer 2 (``tests/e2e/qa/assistant-probes.spec.ts``), every app and role: what people ask.
PROBES = Path(settings.BASE_DIR) / "tests" / "e2e" / "qa" / "probes"


def comparable(text: str) -> str:
    """``text`` as layer 2 compares a probe with the asks (``tests/e2e/assistant-probes-verdict.ts`` ``normalized``):
    lower case, without accents, punctuation or extra spaces."""
    bare = "".join(c for c in unicodedata.normalize("NFD", text) if not unicodedata.combining(c)).lower()
    return " ".join(re.sub(r"[^\w]+|_", " ", bare).split())


def probe_phrases() -> dict[str, str]:
    return {
        comparable(probe["phrase"]): probe["id"]
        for path in sorted(PROBES.glob("*.json"))
        for probe in json.loads(path.read_text(encoding="utf-8"))["probes"]
    }


#: The places a turn gives the person's tools, before the search of the rest (``base.assistant.find_tools``): how far
#: down a person's own words may bring their tool and still have it offered.
WITH_ROOM = assistant.relevance.PLACES


def offered_to(tools: dict[str, Operation], phrase: str, language: str = "es", **ranking) -> list[str]:
    """The tools a turn in ``language`` offers for ``phrase``, best first, as ``base.assistant.relevance.ranking`` ranks them,
    or with what ``ranking`` puts in its place (``synonyms=``…): its ``WITH_ROOM`` places, before the search."""
    return [
        op.name for op in shared.relevant(tools, [phrase], language, **{**assistant.relevance.ranking(tools), **ranking})
    ][:WITH_ROOM]


def assert_its_words_name(label: str, cases: Iterable[tuple[str, str]]) -> None:
    """That in each ``(phrase, stem)`` of ``cases`` the words app ``label`` declares (its ``assistant_synonyms``) name
    ``stem``, and that neither the platform's own words (``base.assistant.relevance.SYNONYMS``) nor live alone do: the app's words
    are what names it."""
    own = apps.get_app_config(label).assistant_synonyms
    for phrase, wanted in cases:
        assert any(wanted in concept for concept in shared.asked([phrase], own).concepts), phrase
        for without in (assistant.relevance.SYNONYMS, ()):
            assert not any(wanted in concept for concept in shared.asked([phrase], without).concepts), phrase


def place_in(offered: list[str], name: str) -> int | None:
    """The place of ``name`` in ``offered`` (1 is first), ``None`` when it is not there."""
    return offered.index(name) + 1 if name in offered else None


def offered_place(tools: dict[str, Operation], name: str, phrase: str, language: str = "es", **ranking) -> int | None:
    """The place a turn offers ``name`` at for ``phrase`` (1 is first), ``None`` when it is not offered at all."""
    return place_in(offered_to(tools, phrase, language, **ranking), name)


def place_of_no_ask(tools: dict[str, Operation], name: str, phrase: str, language: str = "es") -> int | None:
    """``offered_place`` of a tool the person holds for a ``phrase`` that is none of its asks, in any language: every
    ask scores for the phrases that share its words, whatever the language of the turn."""
    assert name in tools  # positive control: the person holds the tool, so its place is known
    assert comparable(phrase) not in {comparable(ask) for asks in shared.asks_of(tools[name]).values() for ask in asks}
    return offered_place(tools, name, phrase, language)


def assert_offered_with_room(
    tools: dict[str, Operation], name: str, phrase: str, language: str = "es", room: int = WITH_ROOM
) -> None:
    """That ``phrase``, a person's words and none of the asks of tool ``name``, brings it among the first ``room`` a
    turn offers."""
    place = place_of_no_ask(tools, name, phrase, language)
    assert place is not None and place <= room, place


def assert_offered_or_found(
    tools: dict[str, Operation], name: str, phrase: str, task: str | None = None, language: str = "es"
) -> None:
    """That ``phrase``, a person's words and none of the asks of tool ``name``, brings it among the tools a turn offers
    or, past them, that the search the model makes for ``task``, said in a few words as the search asks, finds it
    (``base.assistant.find_tools``: the next round offers it). With no ``task``, the turn itself must offer it."""
    offered = place_of_no_ask(tools, name, phrase, language) is not None
    found = task is not None and name in [op.name for op in assistant.relevance.found(tools, task, language)]
    assert offered or found, (name, task)


def test_the_hub_reads_a_placa_as_a_badge_and_an_employee_as_a_person():
    """``base.assistant.relevance.SYNONYMS``: «la placa» is the badge of ``base.person.badge_*`` and «la empleada» a
    ``base.person``, so a request in the words of the till's screens reaches those tools without their own asks."""
    concepts = shared.asked(["quita la placa de la empleada"], assistant.relevance.SYNONYMS).concepts
    assert any(shared.stem("badge") in concept for concept in concepts)
    assert any(shared.stem("person") in concept for concept in concepts)
    assert not any(shared.stem("badge") in concept for concept in shared.asked(["quita la placa de la empleada"]).concepts)


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
def test_what_the_tests_rank_as_offered_is_what_a_turn_offers_before_its_search(context_of):
    tools = assistant.tools.catalog(context_of(Membership.Role.OWNER, "es"))
    turn = [op.name for op in assistant.relevance.relevant(tools, ["vende dos cafés en la mesa 3"], "es")]
    assert turn[-1] == assistant.relevance.FIND_TOOLS
    assert offered_to(tools, "vende dos cafés en la mesa 3") == turn[:-1]


@HUB_DB  # the catalogue is of the apps on in the business (base.activation) and of the person's role
@pytest.mark.parametrize("role", ROLES)
def test_a_tool_the_role_may_not_run_is_not_in_its_catalogue(context_of, role):
    ctx = context_of(role, "en")
    tools = assistant.tools.catalog(ctx)
    on = assistant.tools.active_apps(A)
    lacked = {
        name
        for name, op in registry.items()
        if op.app_label in on
        and assistant.tools.is_tool(op)
        and not ctx.has(op.permission)
        and approvals.label_of(op) is None  # a write a manager may approve is theirs too, as its button is
    }
    assert lacked.isdisjoint(tools), sorted(lacked & set(tools))
    for name, holders in WITNESSES.items():
        assert assistant.tools.is_tool(registry[name]), name  # a tool: only the role can leave it out
        assert (name in tools) is (role in holders), name
        assert (name in lacked) is (role not in holders), name
