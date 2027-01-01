"""The tools of the Hub's assistant (``catalog``): the operations of the apps on in this business (``active_apps``: its
right and its switch) that this person may run: what a screen does, and what has none and says ``ai=AI(...)``
(``live.assistant.is_tool``), but what is kept out with its reason (``not_for_models=…``) — the declarations before
it (``Hidden``, ``INTERNAL``, a «Not an assistant tool»/«System only» dictionary) still keep out the ones that write them —, never
the search of the rest (``base.assistant.find_tools``) nor what is never done from the chat (``NOT_FROM_CHAT``: emptying the
business, a copy of its data and what makes, changes, shows or deletes a secret). A write a manager may approve is theirs
too (``approvals``), unless their role says no to it. A tool runs for the model with ``run``.
"""

from collections.abc import Collection
from types import MappingProxyType

from live import assistant as shared
from live.context import OperationContext, Scope
from live.errors import NotFound
from live.meta import LiveAppConfig, all_live_app_configs
from live.operations import Operation

from base import activation, approvals, entitlement
from base.business import DEFAULT_CURRENCY, business_zone, money_text
from base.operations import business_currency
from base.only_theirs import hearing, told
from base.permissions import RoleHeld, refused_by, role_held

from base import cards
from base.ai import on_behalf
from base.secret_operations import SECRET_OPERATIONS

from . import read_pages, screen_words
from .relevance import FIND_TOOLS

#: Never from the chat, each by the path of the screen where a person does it: emptying the business and a copy of its
#: data (the old hub's «destructive actions of the hub itself»), and what makes, changes, shows or deletes a secret.
NOT_FROM_CHAT = MappingProxyType(
    {"base.hub.reset": "/settings#data", "base.blueprint.export": "/settings#data", **SECRET_OPERATIONS}
)


def is_tool(op: Operation) -> bool:
    """Whether ``op`` is a tool of the Hub's assistant: it is one of its app's (``live.assistant.is_tool``) and it is
    neither done never from the chat (``NOT_FROM_CHAT``) nor the search of the rest, which every turn offers apart."""
    return shared.is_tool(op, not_from_chat=NOT_FROM_CHAT) and op.name != FIND_TOOLS


def active_apps(scope: Scope) -> dict[str, LiveAppConfig]:
    """The apps on in ``scope``'s business: every app of ours but the paid ones it has no right to and the ones it
    turned off (``base.activation``)."""
    left_out = entitlement.blocked_apps(scope) | activation.off_apps(scope)
    return {config.label: config for config in all_live_app_configs() if config.label not in left_out}


def catalog(
    ctx: OperationContext, *, active_labels: Collection[str] | None = None, role: str | None = None
) -> dict[str, Operation]:
    """The tools of ``ctx``'s person: by name, in name order, of the apps on in its business (``active_labels``, else
    ``active_apps``). A write a manager may approve is theirs too, as its button on the screen is: running
    it asks for the approval; not one their role says no to. Their role is read from the business, or is the basic
    ``role`` given, for a catalogue that is nobody's (the assistant's QA export)."""
    held = role_held(ctx.actor, ctx.scope) if role is None else RoleHeld(role, None)
    refused = refused_by(held, approvals.approvable_permissions(all_live_app_configs()))
    tools = shared.catalog(
        ctx,
        active_labels=active_apps(ctx.scope) if active_labels is None else active_labels,
        not_from_chat=NOT_FROM_CHAT,
        approvable=lambda op: approvals.label_of(op) is not None and op.permission not in refused,
    )
    return {name: op for name, op in tools.items() if is_tool(op)}


def run(ctx: OperationContext, op: Operation, arguments: str) -> shared.ToolOutcome:
    """``op`` run for ``ctx`` with the model's ``arguments`` (``live.assistant.run_tool``), its result told as the screens
    write it in the person's language: its hours on the business's clock, each amount by ``money_text``, in the
    currency of the record that names one, else in the business's, each record it names by its key by the name a card
    gives it (``record_name``) and each code its screens name by that name in place of the code, a name the model gives
    back taken as its code (``screen_words``); a page it answers, without its images (``read_pages``). A read the person's role
    kept to their own says so (``only_theirs``)."""
    try:
        business = business_currency(ctx.scope)
    except NotFound:
        business = DEFAULT_CURRENCY
    with hearing() as heard, on_behalf.running():
        words = shared.ResultWords(
            zone=business_zone(),
            money=lambda value, named: money_text(value, named or business, language=ctx.language),
            reference=lambda value, prop: cards.record_name(op, ctx, value, prop),
            by_name=screen_words.told_by_name,
        )
        given = screen_words.given_as_codes(ctx, op, arguments)
        outcome = shared.run_tool(ctx, read_pages.in_words(op), given, words=words)
    return told(outcome) if heard and op.kind == "query" else outcome
