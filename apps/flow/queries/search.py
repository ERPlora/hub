"""The list's search: an automation is found by the words its screens say it with, in the reader's language — its name,
the event that starts it as its row says it, and what its steps do as the editor titles them. The internal names of the
event and of the actions are not words of any screen, so they find nothing.

Those words come from the screens' own catalogues and change with them, so they are put together when searching, never
kept on the row: a business has tens of automations, not thousands."""

from collections.abc import Iterator

from django.db.models import Q, QuerySet
from django.utils import translation

from apps.flow import phrasing
from apps.flow.models import Flow
from base.text_search import contains_text, plain_text

from .catalog import event_choices
from .step_lists import step_lists


def said_like(term: str, flows: QuerySet[Flow], language: str) -> Q:
    """The automations of ``flows`` whose name, or whose words in ``language``, contain ``term``, ignoring case and
    accents."""
    wanted = plain_text(term)
    with translation.override(language):
        found = [
            pk
            for pk, kind, event, steps in flows.values_list("pk", "trigger_kind", "trigger_event", "steps")
            if any(wanted in plain_text(text) for text in _words(kind, event, steps))
        ]
    return contains_text(term, "name") | Q(pk__in=found)


def _words(kind: str, event: str, steps: list[dict]) -> Iterator[str]:
    """What the row says of the event that starts it, and the title of each step in the editor; an «Ask the assistant»
    step, also the actions it may use."""
    said = phrasing.current(steps, (event_choices(event) if kind == Flow.Trigger.EVENT else {}) | step_lists(steps))
    if kind == Flow.Trigger.EVENT:
        yield phrasing.describe_trigger({"kind": "event", "event": event}, said)
    for step in steps:
        yield phrasing.describe_step(step, said)
        if step.get("kind") == "assistant":
            yield from (phrasing.action_words(str(tool), said) for tool in step.get("tools") or [])
