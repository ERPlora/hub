"""What a person does on a screen, a model may do for them too: an operation with a route or a live query is offered to
it (``base.usable_operations.offered_to_a_model``), or it says with ``not_for_models=`` which of the closed list of
reasons (``live.hidden.REASONS``) keeps it out. What is never done from the chat (``NOT_FROM_CHAT``) is told apart, by
its screen."""

import dataclasses

from live.operations import Operation, get, registry
from live.screens import on_screen

from base.assistant.tools import NOT_FROM_CHAT
from base.usable_operations import offered_to_a_model

OFFERED = "demo.item.create"


def is_kept_out_without_a_reason(op: Operation) -> bool:
    # One that still writes ai= says it there, until its app takes it off.
    explained = op.not_for_models is not None or op.name in NOT_FROM_CHAT or op.ai is not None
    return on_screen(op.name) and not explained and not offered_to_a_model(op)


def test_what_a_screen_does_a_model_is_offered_or_it_says_why_not():
    unexplained = sorted(name for name, op in registry.items() if is_kept_out_without_a_reason(op))
    assert not unexplained, (
        "A person does these on a screen and no model is offered them: their permission is one no app declares. Declare"
        " it or say why with not_for_models=:\n" + "\n".join(unexplained)
    )


def test_one_no_person_may_be_given_is_found():
    """A permission no app declares hides it just the same, and nobody would know."""
    nobodys = dataclasses.replace(get(OFFERED), ai=None, permission="demo.nobody")
    assert is_kept_out_without_a_reason(nobodys)
    assert not is_kept_out_without_a_reason(dataclasses.replace(nobodys, not_for_models="system"))


def test_one_that_says_nothing_is_offered():
    assert offered_to_a_model(dataclasses.replace(get(OFFERED), ai=None, confirm=None))
