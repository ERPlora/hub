"""An automation made with a gallery card keeps the card it came from, so the card says how that one is and
«See it» opens it, never another that only starts with the same event and runs the same action (FLOW-F04,
hub#3383)."""

from live.assistant.tools import input_schema
from live.operations import get

from apps.flow.models import Flow

from .conftest import HUB_DB, TASK_STEP, run

pytestmark = HUB_DB

ON_A_NEW_CUSTOMER = {"kind": "event", "event": "customer.customer.created"}


def test_the_card_it_was_made_with_stays_with_it_through_every_change():
    made = run(
        "flow.flow.create",
        {"name": "Welcome a new customer", "trigger": ON_A_NEW_CUSTOMER, "steps": [TASK_STEP], "gallery_card": "welcome"},
    )
    assert made.gallery_card == "welcome"
    assert Flow.objects.get(pk=made.id).gallery_card == "welcome"
    changed = run(
        "flow.flow.update",
        {
            "id": str(made.id),
            "name": "Say hello",
            "trigger": {**ON_A_NEW_CUSTOMER, "filter": {"input.email": {"exists": True}}},
            "steps": [TASK_STEP | {"params": {"title": "Call them"}}],
        },
    )
    assert changed.gallery_card == "welcome"
    assert run("flow.flow.detail", {"id": str(made.id)}).gallery_card == "welcome"
    assert [row.gallery_card for row in run("flow.flow.list", {}).rows] == ["welcome"]


def test_one_made_from_scratch_or_copied_came_from_no_card():
    own = run("flow.flow.create", {"name": "Mine", "trigger": ON_A_NEW_CUSTOMER, "steps": [TASK_STEP]})
    assert own.gallery_card == ""
    from_card = run(
        "flow.flow.create",
        {"name": "Welcome a new customer", "trigger": ON_A_NEW_CUSTOMER, "steps": [TASK_STEP], "gallery_card": "welcome"},
    )
    copy = run("flow.flow.duplicate", {"id": str(from_card.id)})
    assert copy.gallery_card == ""
    assert Flow.objects.get(pk=copy.id).gallery_card == ""


def test_only_the_gallery_button_knows_the_card_the_assistant_is_not_offered_it():
    assert "gallery_card" not in input_schema(get("flow.flow.create"))["properties"]
