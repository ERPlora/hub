"""What the owner reads of a ready-made automation in the editor is in words, in every language of the Hub (FLOW-F36,
FLOW-F38): the instruction of «Ask the assistant» names what it speaks of without the names the code keeps («fill in
`for_the_team`»), and a value a condition compares a datum with is one of the list the editor names that datum's
values by («Source not equal to WhatsApp», never «whatsapp»). Every installed app's recipes are read, on or off
(hub#3019)."""

import re
from collections.abc import Iterator

from django.conf import settings
from django.utils import translation

from apps.flow import recipes
from apps.flow.document import is_path
from apps.flow.queries import catalog

#: A datum of the automation written into the text: the editor shows its words in its place.
BLANK = re.compile(r"\{\{[^{}]*\}\}")
#: A name written as code: between backticks, or in snake case.
AS_CODE = re.compile(r"`[^`\n]*`|(?<![\w.@/-])[a-z][a-z0-9]*(?:_[a-z0-9]+)+(?![\w@])")
#: The comparisons whose value is one of the list of its datum.
FROM_A_LIST = frozenset({"eq", "neq", "in"})


def ready_made() -> list[tuple[str, str, dict]]:
    """``(recipe, language, automation)`` of every recipe of every installed app, in every language of the Hub."""
    found = []
    for config, declared in recipes.declarations():
        recipe = recipes.Recipe(config, declared)
        found += [(recipe.ref, language, recipes.build(recipe, language)) for language, _name in settings.LANGUAGES]
    return found


def compared(automation: dict) -> Iterator[tuple[str, str]]:
    """``(path, value)`` of each comparison of its «Only when…», its conditions and its «Only if…» with a written text,
    one of a list or not: a datum, a yes or a no, a number and empty are said as they are."""
    conditions = [automation["trigger"].get("filter") or {}]
    conditions += [step.get(key) or {} for step in automation["steps"] for key in ("when", "run_if")]
    for condition in conditions:
        for path, comparisons in condition.items():
            for op, value in comparisons.items():
                values = value if isinstance(value, list) else [value]
                yield from ((path, one) for one in values if op in FROM_A_LIST and isinstance(one, str) and one and not is_path(one))


def worded(automation: dict, language: str) -> dict[str, set[str]]:
    """By path, the values of each closed list the editor names in words: the event's data and what each step leaves."""
    with translation.override(language):
        event = automation["trigger"].get("event")
        lists = {f"input.{datum}": values for datum, values in catalog.event_choices(event).items()} if event else {}
        lists |= catalog.step_lists(automation["steps"], language)
    return {path: {str(one["value"]) for one in values} for path, values in lists.items()}


def test_every_ready_made_instruction_of_the_assistant_names_things_in_words():
    read = [(f"{ref} › {step['id']} › {language}", step["prompt"]) for ref, language, automation in ready_made() for step in automation["steps"] if step["kind"] == "assistant"]
    as_code = {where: names for where, prompt in read if (names := AS_CODE.findall(BLANK.sub(" ", prompt)))}

    assert len(read) >= 3 * len(settings.LANGUAGES), "the three WhatsApp answers, at least, are read"
    assert as_code == {}


def test_a_name_written_as_code_is_caught_and_a_datum_in_its_place_is_not():
    prompt = "Answer {{steps.s1.display_name}} and fill in `catalog`; leave what you cannot answer in for_the_team."

    assert AS_CODE.findall(BLANK.sub(" ", prompt)) == ["`catalog`", "for_the_team"]


def test_every_value_a_ready_made_condition_compares_with_is_named_by_its_words():
    unsaid: dict[str, list[str]] = {}
    for ref, language, automation in ready_made():
        lists = worded(automation, language)
        for path, value in compared(automation):
            if value not in lists.get(path, set()):
                unsaid.setdefault(f"{ref} › {language}", []).append(f"{path} {value}")

    assert {"whatsapp_inbox/reservation_confirmed", "whatsapp_inbox/appointment_from_whatsapp"} <= {ref for ref, *_ in ready_made()}
    assert unsaid == {}
