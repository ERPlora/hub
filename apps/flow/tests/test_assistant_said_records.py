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
from base import assistant
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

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
    card = assistant.cards.card(get(write), arguments, language, ctx_for(language=language))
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


@pytest.mark.parametrize(("write", "data"), FLOW_WRITES, ids=[write for write, _ in FLOW_WRITES])
def test_words_several_automations_fit_draw_no_card_and_the_model_hears_it(automations, write, data):
    plan = turn_as(ctx_for(language="es"), call(write, {"flow": "welcome", **data}))
    no_card_but_the_model_hears(plan, "flow.ambiguous_flow")


@pytest.mark.parametrize(("write", "data"), FLOW_WRITES, ids=[write for write, _ in FLOW_WRITES])
def test_words_no_automation_fits_draw_no_card(automations, write, data):
    plan = turn_as(ctx_for(language="es"), call(write, {"flow": "payroll", **data}))
    no_card_but_the_model_hears(plan, "not_found")


@pytest.mark.parametrize(
    ("write", "code"),
    [
        ("flow.recipe.enable", "flow.recipe_not_found"),
        ("flow.recipe.restore", "flow.recipe_not_found"),
        ("flow.recipe.repair", "flow.recipe_not_found"),
        # Turning off looks only for what was built here, as the write does.
        ("flow.recipe.disable", "flow.recipe_not_on"),
    ],
)
def test_a_ready_made_automation_no_app_brings_draws_no_card(write, code):
    plan = turn_as(ctx_for(language="es"), call(write, {"recipe": "appointment/nothing_like_it"}))
    no_card_but_the_model_hears(plan, code)


@pytest.mark.parametrize("write", BUILT_WRITES)
def test_a_ready_made_automation_not_turned_on_here_draws_no_card(write):
    """Nothing was built from it: there is no automation to turn off, restore or repair."""
    plan = turn_as(ctx_for(language="es"), call(write, {"recipe": REF}))
    no_card_but_the_model_hears(plan, "flow.recipe_not_on")


def test_the_yes_deletes_nothing_when_another_automation_fits_the_words_better_before_it():
    """«Birthday» showed «Birthday greeting»; before the yes somebody makes one called «Birthday» (the same name wins
    over one that holds it): the yes deletes neither, and the card it shows now names the new one."""
    first = make_flow("Birthday greeting")
    made = []
    done = yes_to_its_card(
        ctx_for(language="es"), "flow.flow.delete", {"flow": "Birthday"}, meanwhile=lambda: made.append(make_flow("Birthday"))
    )
    assert done["executed"] == []
    assert [(field["name"], field["value"]) for field in done["confirm"]["fields"]] == [("flow", "Birthday")]
    assert Flow.objects.filter(pk__in=[first.pk, made[0].pk], deleted_at__isnull=True).count() == 2


def test_the_yes_deletes_the_automation_its_card_showed():
    """Positive control: nothing changed between the card and the yes."""
    flow = make_flow("Birthday greeting")
    done = yes_to_its_card(ctx_for(language="es"), "flow.flow.delete", {"flow": "Birthday"})
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert Flow.objects.get(pk=flow.pk).deleted_at is not None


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


def test_one_whose_ready_made_one_no_app_brings_any_more_is_still_turned_off():
    """Turning it off looks only for what was built here, as before: its app stopped bringing it, and it is named and
    paused all the same."""
    gone = make_flow("Old reminder", recipe="appointment/no_longer_brought")
    said = {"recipe": "appointment/no_longer_brought"}
    assert shown("flow.recipe.disable", said, "es") == {"recipe": "Old reminder"}
    done = yes_to_its_card(ctx_for(language="es"), "flow.recipe.disable", said)
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert Flow.objects.get(pk=gone.pk).enabled is False


def test_whoever_may_not_manage_automations_hears_no_automation_named_by_their_words():
    """The accountant may not change automations: the tool is not at hand for them, so the refusal comes before any read
    of what was said, and nothing names the automation the words fit."""
    make_flow("Birthday greeting")
    plan = turn_as(ctx_for("hub_accountant", language="es"), call("flow.flow.delete", {"flow": "birthday"}))
    assert (plan["confirm"], plan["pending"]) == (None, [])
    assert [(row["outcome"], row["code"]) for row in plan["executed"]] == [("refused", "not_available")]
    assert "Birthday greeting" not in str(plan)
