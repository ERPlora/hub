"""The actions of the apps on that a request names and the person's role does not let them do (``named``), and what the
model hears of them (``said``).

A turn offers only the person's tools (``base.assistant.tools.catalog``), so the model never knew that what was asked
exists and is not theirs: it did something near it with the tools it had, a refund for a void their role says no to. An
action is named when the person's words, or the model's searches, ask for what it does (its verb: «anula» voids,
«cancela» cancels) and it ranks before every tool of theirs for them among the tools of whoever holds every permission:
best first and ``NAMED`` at most. Words that ask for no action («gracias», «¿cuánto vendí hoy?») name none. It stays
out of the turn's tools.
"""

import dataclasses
import itertools
from collections.abc import Iterable

from django.utils import translation
from live import assistant as shared
from live.context import OperationContext
from live.operations import Operation

from base.assistant import relevance, tools
from base import cards
from base.assistant.who_can import who_can
from base.permissions import role_held

#: The actions a turn names at most: the first say which it is, and each one more is tokens in every call of the request.
NAMED = 3
#: What every turn offers anybody, and the search: they name no action.
OFFERED_TO_ALL = frozenset({*relevance.ALWAYS, relevance.FIND_TOOLS})

HEADER = (
    "Actions of the apps on that what was asked names first and that their role does not let them do (no tools of yours):"
)
RULE = (
    "If what they ask is one of them, never do it, nor anything in its place, with another tool: say in one sentence "
    "that their role does not let them do it and who can, as its line says. Offer another way only as a question."
)


def named(
    ctx: OperationContext, theirs: dict[str, Operation], texts: Iterable[str], searched: Iterable[str]
) -> list[Operation]:
    """The actions not among ``theirs``, ``ctx``'s person's tools, that ``texts`` and the model's ``searched`` tasks ask
    for by their verb and that rank first for them among the tools of the apps on: before any of theirs, best first and
    ``NAMED`` at most."""
    texts, searched = list(texts), list(searched)
    verbs = shared.asked([*texts, *searched], relevance.synonyms()).verbs
    if not verbs:
        return []
    anyones = tools.catalog(dataclasses.replace(ctx, permissions=frozenset({"*"})))
    ranked = relevance.relevant(anyones, texts, ctx.language, searched=searched)
    first = itertools.takewhile(lambda op: op.name not in theirs, (op for op in ranked if op.name not in OFFERED_TO_ALL))
    return [op for op in first if not verbs.isdisjoint(op.name.rsplit(".", 1)[1].split("_"))][:NAMED]


def said(ctx: OperationContext, actions: list[Operation]) -> str:
    """The lines of the instructions on ``actions`` (``named``), each with its app, what it does and who can (the roles
    above the person's invitation that hold its permission), and what the model does with them. Nothing when there
    are none."""
    if not actions:
        return ""
    held = role_held(ctx.actor, ctx.scope)
    invitation = held.invitation if held else ""
    with translation.override(ctx.language):
        lines = [
            f"- «{cards.app_name(op)}»: {shared.description(op)}"
            f" Who can: {who_can(invitation, op.permission, ctx.language)}."
            for op in actions
        ]
    return "\n".join([HEADER, *lines, RULE])
