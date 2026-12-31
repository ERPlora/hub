"""What the assistant's model reads of a customer's stage and source: beside their codes, the names her card shows, in
the person's language.

Created in Spanish, Lucía's card says «Contacto» and «En el local»; the model only read «lead» and «walk_in», and wrote
them as they came: «Ha quedado con la etapa «lead» y origen «walk-in»».
"""

import json
from pathlib import Path

import pytest
from live.operations import get

from apps.customer.models import Activity
from apps.customer.tests.conftest import HUB_DB, in_business_a, told_in_a_turn
from base.tests.screen_read import read_as
from base.tests.test_assistant_screen_names import closed_lists

__all__ = ["in_business_a"]
pytestmark = HUB_DB

#: What the customer's card on the screen says, in Spanish.
SCREEN = json.loads((Path(__file__).parents[1] / "frontend" / "locale" / "es.json").read_text())["customer"]


def told(operation: str, arguments: dict, *, yes: bool = False) -> dict:
    """What the model reads of the tool ``operation`` run in a turn of an employee in Spanish (``told_in_a_turn``)."""
    return told_in_a_turn(operation, arguments, ask="Da de alta a una clienta nueva.", role="hub_employee", yes=yes)


def test_a_new_customer_reaches_the_model_with_her_stage_and_source_as_her_card_names_them():
    created = told("customer.customer.create", {"name": "Lucía Gómez QA"}, yes=True)
    assert (created["lifecycle_stage"], created["source"]) == (SCREEN["stage"]["lead"], SCREEN["source"]["walk_in"])
    assert not {"lifecycle_stage", "source"} & set(created.get("screen_names", {}))


def test_a_list_of_customers_names_each_stage_once_however_many_rows_have_it():
    for name in ("Ana", "Bea", "Carla"):
        told("customer.customer.create", {"name": name}, yes=True)
    rows = told("customer.customer.list", {})
    assert [row["lifecycle_stage"] for row in rows["rows"]] == [SCREEN["stage"]["lead"]] * 3
    assert "rows.lifecycle_stage" not in rows.get("screen_names", {})


# ── The kind of an entry of the activity ─────────────────────────────────────────────────────────────────────────────

ACTIVITY_READS = ("customer.activity.list", "customer.activity.add", "customer.note.add")


@pytest.mark.parametrize("operation", ACTIVITY_READS)
def test_the_kind_of_an_entry_is_declared_as_the_app_s_own_kinds_beside_another_app_s_key(operation):
    [kind] = [closed for closed in closed_lists(get(operation)) if closed.name == "kind"]
    assert kind.declared
    assert set(kind.values) == set(Activity.Kind.values)


def test_an_entry_reaches_the_model_as_the_activity_titles_it():
    """An entry of the app by the name of its kind, the one the activity shows; another app's, by the title the
    activity shows for it, which comes beside its key: no screen names that key, which its writer chose."""
    rows = {"rows": [{"kind": "note_added", "title": ""}, {"kind": "workshop.visit", "title": "Vino al taller"}]}
    told = read_as("customer.activity.list", rows, "es")
    assert told == {
        "rows": [{"kind": SCREEN["activity"]["kinds"]["note_added"], "title": ""}, {"kind": "workshop.visit", "title": "Vino al taller"}]
    }
