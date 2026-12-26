"""A column of a source whose values are the codes of a closed list its screens name (a customer's stage, «lead»)
carries beside it the name its screens give each value in the language of whoever asks («Contacto»), so a block groups
and shows the stage by that name: from Customers › «Analyse», «Customers by stage» said «Lead», «Primera compra» and
«Posible cliente» where the list and the card say «Contacto» and «1ª compra». The code stays: a filter takes it."""

import json
from pathlib import Path

import pytest
from live import assistant as shared
from live.operations import registry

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
