"""Who did something, in the data the screens receive: a person by their name, or the platform said as the platform,
never by the mark it signs with (``system``, ``flow_run:…``, a recovery's)."""

import ast
import re
import typing
from collections.abc import Iterator
from pathlib import Path

import pytest
from django.apps import apps
from django.contrib.auth import get_user_model
from django.utils import translation
from live.live_registry import live_registry
from live.operations import registry as operations
from ninja import Schema
from pydantic import BaseModel

from base.models import HubUser
from base.actors import AGENT, by_platform
from base.tests.actors import RUN
from base.tests.routes import spa_route_map
from base.who_acted import PersonName, name_on_paper, platform_fields, says_platform

HUB = Path(__file__).resolve().parents[2]

#: How the apps call whoever acted: ``created_by``, ``approved_by_name``, ``actor``, ``author_name``, ``waiter``…
WHO_ACTED = re.compile(r"(^|_)(by|by_name|by_username|actor|author_name|waiter|waiter_name|who)$")
#: What gives an app the name, or the mark, of whoever acts in an operation.
NAMES_THE_CALLER = frozenset({"actor", "_actor", "acting_name", "actor_name", "actor_label"})
#: Fields called ``by`` that name the datum a read looks a record up with, no one who acted.
NOT_WHO_ACTED = {"base.schemas.operations.CurrencyRead.by", "base.schemas.operations.RecordRead.by"}
MARKS = ("system", f"flow_run:{RUN}", f"copy_recovery:{RUN}")


class Entry(Schema):
    created_by: str
    by_platform: bool = says_platform("created_by")
    voided_by: str = ""
    voided_by_platform: bool = says_platform("voided_by", unsigned=False)
    waiter: PersonName = ""


class TestThePiece:
    @pytest.mark.parametrize("mark", MARKS)
    def test_what_the_platform_did_says_so_next_to_its_mark(self, mark):
        entry = Entry.model_validate({"created_by": mark, "voided_by": mark, "waiter": mark})
        assert entry.model_dump() == {
            "created_by": mark, "by_platform": True, "voided_by": mark, "voided_by_platform": True, "waiter": "",
        }

    @pytest.mark.parametrize("name", ["Marta Ruiz", "API · Zapier"])
    def test_a_person_and_an_api_key_keep_their_name(self, name):
        entry = Entry.model_validate({"created_by": name, "voided_by": name, "waiter": name})
        assert entry.model_dump() == {
            "created_by": name, "by_platform": False, "voided_by": name, "voided_by_platform": False, "waiter": name,
        }

    @pytest.mark.parametrize("language, said", [("en", "ERPlora Agent"), ("es", "Agente de ERPlora")])
    def test_the_agent_is_named_in_the_reader_s_language_and_is_not_the_platform(self, language, said):
        entry = Entry.model_validate({"created_by": AGENT})
        assert entry.by_platform is False
        with translation.override(language):
            assert name_on_paper(AGENT) == said

    def test_nobody_is_the_platform_except_where_it_has_not_happened_yet(self):
        entry = Entry.model_validate({"created_by": ""})
        assert (entry.by_platform, entry.voided_by_platform) == (True, False)

    def test_a_row_of_the_database_says_it_too(self):
        row = type("Row", (), {"created_by": "system", "voided_by": "", "waiter": "system"})()
        entry = Entry.model_validate(row)
        assert (entry.by_platform, entry.voided_by_platform, entry.waiter) == (True, False, "")

    @pytest.mark.parametrize("mark", MARKS)
    def test_on_paper_the_platform_is_named_in_the_readers_language(self, mark):
        said = {}
        for language in ("en", "es"):
            with translation.override(language):
                said[language] = (name_on_paper(mark), name_on_paper("Marta Ruiz"))
        assert said == {"en": ("Done by the platform", "Marta Ruiz"), "es": ("Lo hizo la plataforma", "Marta Ruiz")}


def people_pointed_to() -> dict[str, set[str]]:
    """The keys to a person of each app (``created_by``, ``author``): the name read through one is always a person's."""
    people = (HubUser, get_user_model())
    found: dict[str, set[str]] = {}
    for model in apps.get_models():
        for field in model._meta.concrete_fields:
            if field.related_model in people:
                found.setdefault(model._meta.app_label, set()).add(field.name)
    return found


def schemas_in(annotation, seen: set) -> Iterator[type[BaseModel]]:
    if isinstance(annotation, type) and issubclass(annotation, BaseModel):
        if annotation not in seen:
            seen.add(annotation)
            yield annotation
            for field in annotation.model_fields.values():
                yield from schemas_in(field.annotation, seen)
        return
    for inside in typing.get_args(annotation):
        yield from schemas_in(inside, seen)


def is_text(annotation) -> bool:
    return annotation is str or set(typing.get_args(annotation)) == {str, type(None)}


def leaks(schema: type[BaseModel], people: set[str]) -> list[str]:
    """The fields of ``schema`` with the name of whoever acted that could reach a screen as the platform's mark: neither
    a ``PersonName``, nor read through a key to a person, nor with its ``says_platform`` beside it."""
    said = platform_fields(schema)
    [never_a_mark] = PersonName.__metadata__
    return [
        name
        for name, field in schema.model_fields.items()
        if WHO_ACTED.search(name)
        and is_text(field.annotation)
        and name not in said
        and never_a_mark not in field.metadata
        and not any(name.endswith(f"{key}_name") for key in people)
    ]


def app_of(schema: type[BaseModel]) -> str:
    """The app that declares ``schema``: ``apps.tip.schemas.pools`` is Tips', ``base.schemas.people`` the platform's."""
    package, module, *_ = schema.__module__.split(".")
    return module if package == "apps" else package


def received_by_a_screen() -> set[str]:
    """The operations whose data a screen receives: its live queries and those it calls."""
    return set(live_registry.subscribable) | {operation for _, _, operation in spa_route_map("")}


class TestEveryScreen:
    def test_the_check_finds_a_mark_that_could_reach_a_screen(self):
        class Leaky(Schema):
            created_by: str
            author_name: str | None
            sent_by_name: str
            deleted: bool

        assert leaks(Leaky, {"sent_by"}) == ["created_by", "author_name"]
        assert leaks(Entry, set()) == []

    def test_no_screen_receives_the_platform_by_its_mark(self):
        people, seen = people_pointed_to(), set()
        found = {
            f"{schema.__module__}.{schema.__name__}.{field}"
            for name in received_by_a_screen()
            for schema in schemas_in(operations[name].output, seen)
            for field in leaks(schema, people.get(app_of(schema), set()))
        }
        assert found == NOT_WHO_ACTED


def kept_from_the_caller(source: str) -> set[str]:
    """What ``source`` calls the text where it keeps whoever acts: ``created_by=actor(ctx)``, ``x.closed_by = …``."""
    found = set()
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.keyword):
            pairs = [(node.arg, node.value)]
        elif isinstance(node, ast.Assign):
            pairs = [(getattr(target, "attr", None), node.value) for target in node.targets]
        else:
            continue
        for name, value in pairs:
            value = value.value if isinstance(value, ast.Subscript) else value
            called = getattr(value, "func", None)
            if name and getattr(called, "id", getattr(called, "attr", "")) in NAMES_THE_CALLER:
                found.add(name)
    return found


def test_whoever_acts_is_kept_under_a_name_the_check_knows():
    """An app that keeps whoever acts under another name would be out of the check above."""
    kept = {
        name
        for folder in ("apps", "base")
        for path in sorted((HUB / folder).rglob("*.py"))
        if not {"tests", "migrations"} & set(path.parts)
        for name in kept_from_the_caller(path.read_text())
    }
    assert {"created_by", "counted_by", "actor", "waiter"} <= kept
    assert sorted(name for name in kept if not WHO_ACTED.search(name)) == []


def test_every_mark_an_app_signs_with_is_known_as_the_platform():
    """An app that acts for nobody signed in (a public page, a run) signs with a text of its own, kept in a constant
    ``…_ACTOR``: one ``by_platform`` does not know would be read as somebody's name."""
    marks = {
        f"{path.relative_to(HUB)}:{node.targets[0].id}": node.value.value
        for folder in ("apps", "base")
        for path in sorted((HUB / folder).rglob("*.py"))
        if not {"tests", "migrations"} & set(path.parts)
        for node in ast.parse(path.read_text()).body
        if isinstance(node, ast.Assign)
        and getattr(node.targets[0], "id", "").endswith("_ACTOR")
        and isinstance(node.value, ast.Constant)
    }
    assert {"flow_run:", "online booking", "online order", "ticket code"} <= set(marks.values())
    assert [where for where, mark in marks.items() if not by_platform(mark)] == []
