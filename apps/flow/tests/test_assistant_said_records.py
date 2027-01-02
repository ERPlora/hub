"""A write of Automations that takes an automation or a ready-made one by the words a person said shows on its card the
one it found, never only those words: «delete the birthday one» says «Birthday greeting». The card reads each of them as
the write will find it, and the write checks it with that same read before any card: words several automations fit, or
none, draw no card and the model asks which one; and the yes holds only for what the card showed (hub#3364, FLOW-F03,
FLOW-F06, FLOW-F07, FLOW-F12, FLOW-F14, FLOW-F15, FLOW-F33 to FLOW-F36, BASE-F97)."""

import pytest
from django.utils import timezone
from live.errors import NotFound
from live.operations import get

from apps.flow.models import Flow
from base import cards

from .conftest import HUB_DB, ctx_for, make_flow, run

pytestmark = HUB_DB

REF = "appointment/customer_cancelled"
#: The ready-made automation's name, as the recipes' screen says it in each language.
RECIPE = {"en": "Fill the gap when a customer cancels", "es": "Cubrir el hueco cuando un cliente cancela"}


@pytest.fixture
def automations():
    """Two automations a «welcome» fits and one a «birthday» does."""
    for name in ("Welcome new customers", "Welcome back", "Birthday greeting"):
        make_flow(name)


@pytest.fixture
def built():
    """The ready-made automation turned on here, renamed by the owner afterwards."""
    run("flow.recipe.enable", {"recipe": REF})
    Flow.objects.filter(recipe=REF).update(name="Our cancelled slots")


#: Each write of an automation with what a person says of it, beside the data each one needs.
FLOW_WRITES = [
    ("flow.flow.update", {"name": "Happy birthday"}),
    ("flow.flow.set_enabled", {"enabled": False}),
    ("flow.flow.duplicate", {}),
    ("flow.flow.delete", {}),
    ("flow.flow.grant", {"operations": ["task.task.create"]}),
    ("flow.flow.run", {}),
]
#: The writes that act on the automation built from a ready-made one.
BUILT_WRITES = ["flow.recipe.disable", "flow.recipe.restore", "flow.recipe.repair"]


def shown(write: str, arguments: dict, language: str) -> dict:
    card = cards.card(get(write), arguments, language, ctx_for(language=language))
    return {field["name"]: field["value"] for field in card["fields"]}


@pytest.mark.parametrize("language", ["es", "en"])
def test_an_automation_said_by_words_is_shown_as_the_one_the_write_finds(automations, language):
    """«birthday» is «Birthday greeting», as the list names it: never the words said."""
    for write, data in FLOW_WRITES:
        assert shown(write, {"flow": "birthday", **data}, language)["flow"] == "Birthday greeting", write


@pytest.mark.parametrize("language", ["es", "en"])
def test_a_ready_made_automation_is_shown_by_its_name_or_by_the_automation_built_from_it(built, language):
    """Turning one on names the ready-made automation as the recipes' screen does; turning it off, restoring it and
    repairing it name the automation built from it, as the list does."""
    assert shown("flow.recipe.enable", {"recipe": REF}, language)["recipe"] == RECIPE[language]
    for write in BUILT_WRITES:
        assert shown(write, {"recipe": REF}, language)["recipe"] == "Our cancelled slots", write


def test_with_its_id_beside_the_words_the_card_names_the_automation_once():
    """The write takes it by its id and leaves the words aside: the card names it once, by the id."""
    flow = make_flow("Birthday greeting")
    assert shown("flow.flow.delete", {"id": str(flow.pk), "flow": "birthday"}, "es") == {"id": "Birthday greeting"}


# ── The automation built from a ready-made one (flow.recipe.automation) ───────────────────────────────────────────────


def test_the_automation_built_from_a_ready_made_one_is_found_by_it(built):
    found = run("flow.recipe.automation", {"recipe": REF})
    assert (found.id, found.name) == (Flow.objects.get(recipe=REF).pk, "Our cancelled slots")


def test_of_one_deleted_and_one_built_again_the_one_found_is_the_one_not_deleted(built):
    old = Flow.objects.get(recipe=REF)
    old.deleted_at = timezone.now()
    old.save(update_fields=["deleted_at"])
    again = run("flow.recipe.enable", {"recipe": REF}).flow
    assert run("flow.recipe.automation", {"recipe": REF}).id == again.id != old.pk


@pytest.mark.parametrize("deleted", [False, True], ids=["never-turned-on", "deleted"])
def test_with_no_automation_built_from_it_none_is_found(built, deleted):
    if deleted:
        Flow.objects.filter(recipe=REF).update(deleted_at=timezone.now())
    with pytest.raises(NotFound) as none:
        run("flow.recipe.automation", {"recipe": "appointment/nothing_like_it" if not deleted else REF})
    assert none.value.code == "flow.recipe_not_on"


