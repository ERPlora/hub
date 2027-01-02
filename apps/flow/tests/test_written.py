"""An automation in an answer says the schema of its document and keeps it as it is written."""

import re
from pathlib import Path

import pytest
from pydantic import TypeAdapter

import apps.flow.services
from apps.flow.schemas.drafts import DraftOut
from apps.flow.schemas.flows import FlowOut
from apps.flow.schemas.recipe_flows import RecipeOut
from apps.flow.schemas.runs import RunOut
from apps.flow.schemas.written import WrittenLog, WrittenSteps
from config.openapi import OwnerNamedJsonSchema

KINDS = ["ask", "assistant", "command", "condition", "delay", "http", "query"]


def _kinds(said: dict) -> list[str]:
    return sorted(said["discriminator"]["mapping"])


@pytest.mark.parametrize("answer", [FlowOut, RecipeOut])
def test_an_automation_says_each_kind_of_start_and_of_step(answer):
    said = answer.model_json_schema(mode="serialization", schema_generator=OwnerNamedJsonSchema)["properties"]
    assert _kinds(said["trigger"]) == ["at", "event", "manual", "schedule"]
    assert _kinds(said["steps"]["items"]) == KINDS


def test_a_draft_says_what_may_be_proposed_and_a_run_every_step():
    draft = DraftOut.model_json_schema(mode="serialization", schema_generator=OwnerNamedJsonSchema)
    definition = draft["$defs"]["flow.DraftDefinitionIn"]
    assert _kinds(definition["properties"]["steps"]["items"]) == ["command", "condition", "delay"]
    assert _kinds(RunOut.model_json_schema(mode="serialization", schema_generator=OwnerNamedJsonSchema)["properties"]["steps"]["items"]) == KINDS


def test_an_entry_of_the_log_says_every_outcome_the_engine_writes():
    said = RunOut.model_json_schema(mode="serialization", schema_generator=OwnerNamedJsonSchema)
    entry = said["$defs"]["flow.LogEntryOut"]["properties"]
    written = {
        outcome
        for path in Path(apps.flow.services.__path__[0]).glob("*.py")
        for outcome in re.findall(r'_(?:log|mark_calling)\([^()]*?, "(\w+)", ', path.read_text())
    }
    assert written and written <= set(entry["outcome"]["enum"])


@pytest.mark.parametrize("kind", [WrittenSteps, WrittenLog])
def test_what_is_written_comes_as_it_is_kept_without_filling_in_what_it_left_out(kind):
    kept = [{"id": "s1", "kind": "ask", "title": "Sure?", "of_an_older_version": 1}]
    assert TypeAdapter(kind).validate_python(kept) == kept
    assert TypeAdapter(kind).dump_python(kept, mode="json") == kept
