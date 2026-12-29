"""A column of a source whose values are the codes of a closed list its screens name (a customer's stage, «lead»)
carries beside it the name its screens give each value in the language of whoever asks («Contacto»), so a block groups
and shows the stage by that name: from Customers › «Analyse», «Customers by stage» said «Lead», «Primera compra» and
«Posible cliente» where the list and the card say «Contacto» and «1ª compra». The code stays: a filter takes it."""

import dataclasses
import json
from pathlib import Path
from typing import Literal

import pytest
from live import assistant as shared
from live.operations import registry
from pydantic import create_model

from apps.reports import assistant, code_names, record_names, sources
from base import list_reading
from base.tests.test_assistant_screen_names import closed_lists

from .conftest import HUB_DB, ctx_for, read, run, table

#: What the customers' list and card call each stage, by language.
STAGES = {
    language: json.loads((Path(__file__).parents[2] / "customer/frontend/locale" / f"{language}.json").read_text())[
        "customer"
    ]["stage"]
    for language in ("en", "es")
}


def header(data: sources.SourceData) -> list[str]:
    return data.content.splitlines()[0].split(",")


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_a_customers_stage_goes_by_the_name_her_card_gives_it_in_the_language_of_whoever_asks(language):
    run("customer.customer.create", {"name": "Lucía Gómez"})
    data = read("customers", ctx_for("hub_admin", language=language))
    columns = header(data)
    assert columns[columns.index("lifecycle_stage") + 1] == "lifecycle_stage_name"
    [row] = table(data)
    assert (row["lifecycle_stage"], row["lifecycle_stage_name"]) == ("lead", STAGES[language]["lead"])


@HUB_DB
def test_the_model_that_writes_the_code_is_told_which_column_holds_the_names():
    told = assistant.source_text(ctx_for("hub_admin"), sources.SOURCES["customers"])
    assert f"lifecycle_stage_name ({code_names.TOLD % {'column': 'lifecycle_stage'}})" in told


# The whole class: every closed list a list holds goes with the names its screens give it


def _named_lists(op) -> dict[str, str]:
    """The columns of the rows of the list ``op`` whose values are the codes of a closed list its screens name, as the
    assistant's tools tell them (``closed_lists``), each with the column of its names: «_names» for a list of codes."""
    return {
        closed.name: f"{closed.name}_names" if closed.path.endswith("[]") else f"{closed.name}_name"
        for closed in closed_lists(op)
        if closed.path.removesuffix("[]") == f"rows[].{closed.name}"
        and any(shared.screen_name(op, closed.name, closed.mark, value) for value in closed.values)
    }


@HUB_DB
def test_every_closed_list_of_a_list_goes_with_the_names_its_screens_give_it():
    ctx = ctx_for("hub_owner")
    unnamed = {}
    for name in sorted(registry):
        op = list_reading.list_operation(name)
        if op is None:
            continue
        seen = list_reading.columns(ctx, op)
        columns = record_names.header(seen, code_names.codings(op, list_reading.row_schema(op), seen))
        missing = sorted(column for column, names in _named_lists(op).items() if column in seen and names not in columns)
        if missing:
            unnamed[name] = missing
    assert unnamed == {}


def test_the_class_finds_the_stage_of_the_customers():
    assert _named_lists(registry["customer.customer.list"])["lifecycle_stage"] == "lifecycle_stage_name"


# The edges of a column of codes

LIST = registry["customer.customer.list"]
STAGE = code_names.Coding("lifecycle_stage", "lifecycle_stage_name", None, False)


def test_a_row_without_a_code_has_no_name_and_a_code_no_screen_names_goes_as_it_is():
    names = code_names.Names(LIST, "es")
    assert [names.of(STAGE, value) for value in (None, "", "lead", "gone")] == [None, None, STAGES["es"]["lead"], "gone"]


def test_a_list_of_codes_goes_with_the_name_of_each_and_an_empty_one_with_none():
    several = dataclasses.replace(STAGE, column="lifecycle_stage_names", many=True)
    names = code_names.Names(LIST, "es")
    assert names.of(several, ["lead", "gone"]) == [STAGES["es"]["lead"], "gone"]
    assert [names.of(several, value) for value in (None, [])] == [[], []]


def test_the_same_code_of_two_columns_is_named_by_each_and_asked_once_however_many_rows_hold_it(monkeypatch):
    asked = []

    def screen_name(op, name, mark, code):
        asked.append((name, code))
        return f"{name} {code}"

    monkeypatch.setattr(code_names.shared, "screen_name", screen_name)
    names, kind = code_names.Names(LIST, "es"), code_names.Coding("kind", "kind_name", None, False)
    assert [names.of(coding, "new") for coding in (STAGE, kind, STAGE)] == ["lifecycle_stage new", "kind new", "lifecycle_stage new"]
    assert asked == [("lifecycle_stage", "new"), ("kind", "new")]


def test_a_column_of_codes_gets_no_names_when_no_screen_names_them_or_the_row_brings_them_already():
    row = list_reading.row_schema(LIST)
    assert "lifecycle_stage" in [coding.of for coding in code_names.codings(LIST, row, ["lifecycle_stage"])]
    named = create_model("Named", __base__=row, lifecycle_stage_name=(str, ""))
    unknown = create_model("Unknown", __base__=row, probe=(Literal["one", "two"], "one"))
    assert code_names.codings(LIST, named, ["lifecycle_stage"]) == []
    assert code_names.codings(LIST, unknown, ["probe"]) == []


def test_a_yes_or_no_has_no_column_of_names():
    """The assistant hears «Stock control: on» beside it; a block paints the yes or no as it is."""
    op = registry["inventory.product.list"]
    row = list_reading.row_schema(op)
    assert shared.screen_name(op, "track_stock", None, True) is not None
    assert not {"track_stock", "tracks_stock"} & {coding.of for coding in code_names.codings(op, row, list(row.model_fields))}
