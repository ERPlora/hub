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
from apps.customer.tests.conftest import HUB_DB, in_business_a
from base.tests.test_assistant_screen_names import closed_lists

__all__ = ["in_business_a"]
pytestmark = HUB_DB

#: What the customer's card on the screen says, in Spanish.
SCREEN = json.loads((Path(__file__).parents[1] / "frontend" / "locale" / "es.json").read_text())["customer"]


# ── The kind of an entry of the activity ─────────────────────────────────────────────────────────────────────────────

ACTIVITY_READS = ("customer.activity.list", "customer.activity.add", "customer.note.add")


@pytest.mark.parametrize("operation", ACTIVITY_READS)
def test_the_kind_of_an_entry_is_declared_as_the_app_s_own_kinds_beside_another_app_s_key(operation):
    [kind] = [closed for closed in closed_lists(get(operation)) if closed.name == "kind"]
    assert kind.declared
    assert set(kind.values) == set(Activity.Kind.values)


