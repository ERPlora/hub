"""What the three automatic answers have in common (WHATSAPP_INBOX-F20, F43, F44): what the assistant hears of the
business, what it hands over beside its answer, and what the steps after it do with it."""

import pytest

from apps.flow import document, recipes
from apps.whatsapp_inbox.tests.conftest import HUB_DB, A

pytestmark = HUB_DB

ANSWERS = [
    f"whatsapp_inbox/{name}" for name in ("appointment_from_whatsapp", "reservation_from_whatsapp", "questions_from_whatsapp")
]


def built(ref: str, language: str = "en") -> list[dict]:
    [recipe] = [recipe for recipe in recipes.shelf(A)[0] if recipe.ref == ref]
    return recipes.build(recipe, language)["steps"]


def the_assistants(steps: list[dict]) -> dict:
    [found] = [step for step in steps if step["kind"] == "assistant"]
    return found


@pytest.mark.parametrize("ref", ANSWERS)
@pytest.mark.parametrize("language", ["en", "es"])
def test_the_assistant_hears_what_the_business_shows_as_a_quotation(ref, language):
    steps = built(ref, language)
    [read] = [step for step in steps if step.get("operation") == "whatsapp_inbox.public_info.get"]
    prompt = the_assistants(steps)["prompt"]
    assert steps.index(read) < steps.index(the_assistants(steps))
    assert read["on_error"] == "continue"  # a business that cannot be read never leaves them without an answer
    assert f"\n———\n{{{{steps.{read['id']}.about}}}}\n\n{{{{steps.{read['id']}.catalog}}}}\n———\n" in prompt
    assert len(prompt) <= 4000


@pytest.mark.parametrize("ref", ANSWERS)
@pytest.mark.parametrize(("language", "soon", "team"), [
    ("en", "as soon as possible", "someone from the team will answer"),
    ("es", "lo antes posible", "alguien del equipo le contestará"),
])
def test_whoever_is_left_to_the_team_is_told_they_answer_as_soon_as_possible(ref, language, soon, team):
    lines = [line for line in the_assistants(built(ref, language))["prompt"].splitlines() if team in line]
    assert len(lines) == 2  # what it does not know, and what it cannot do from here
    assert all(soon in line for line in lines)


@pytest.mark.parametrize("ref", ANSWERS)
def test_what_it_does_not_know_marks_the_conversation_once_its_answer_is_sent(ref):
    steps = built(ref)
    a = the_assistants(steps)["id"]
    assert set(the_assistants(steps)["also"]) == {"catalog", "for_the_team"}
    [reply] = [step for step in steps if step.get("params", {}).get("text") == "{{steps.%s.text}}" % a]
    mark = steps[steps.index(reply) + 1]
    assert reply["params"]["catalog"] == f"steps.{a}.catalog"
    assert mark["operation"] == "whatsapp_inbox.conversation.flag"
    for for_the_team, sent, marks in (("the terrace", True, True), ("", True, False), ("the terrace", False, False)):
        data = {"input": {}, "steps": {a: {"text": "Hi", "for_the_team": for_the_team}, reply["id"]: {"sent": sent}}}
        assert document.holds(mark["run_if"], data) is marks, (for_the_team, sent)


def test_the_three_share_the_same_steps_around_their_own():
    def around(ref: str) -> list[tuple]:
        return [(step["kind"], step.get("operation")) for step in built(ref) if step.get("operation", "whatsapp_inbox.").startswith("whatsapp_inbox.")]

    assert around(ANSWERS[0]) == around(ANSWERS[1]) == around(ANSWERS[2])
