"""The assistant's chat: a turn and a report (``base.assistant.*``).
"""

import contextlib
import dataclasses
import json
from collections.abc import Iterator

from django.utils import timezone, translation
from django.utils.translation import gettext, pgettext
from live import assistant as shared
from live.context import OperationContext
from live.errors import OperationError, Unauthorized
from live.operations import get as get_operation
from live.operations import operation

from base import approvals as approval_rules
from base import activation, assistant, platform_screens, queries
from base import cards
from base.ai import attachments
from base.permissions import ADMINISTER_HUB, VIEW_HOME
from base.schemas.assistant import (
    AssistantReportIn,
    AssistantReportOut,
    AssistantTurnIn,
    AssistantTurnOut,
)

#: What the model hears of a tool that did not run (in English, as its instructions).
NOT_AVAILABLE = "This tool is not available to this person here: nothing was done."
#: What the model hears on the last round of a request, the one that offers it no tool.
LAST_ROUND = (
    "This request has used all its steps: no more tools. Answer the person now: say what was done and what is left, "
    "for them to ask for it in another message."
)
#: What the model hears of a tool it asked for anyway after that round.
OUT_OF_STEPS = f"Nothing was done. {LAST_ROUND}"


def linkable_screens(ctx: OperationContext, apps: dict) -> dict[str, str]:
    """The screens the assistant may link: the platform's, each of its tabs the person may open as its help names it
    (``platform_screens.SCREENS``) with the menu's «›», and the menus of the apps on (``apps``), by name. A tab of its
    own keeps a screen of the platform apart from an app's of the same name: Employees › Roles, not Staff › Roles."""
    with translation.override(ctx.language):
        screens = {
            "/": pgettext("base", "Home"),
            # In everybody's menu.
            "/employees": pgettext("base", "Employees"),
            "/apps": pgettext("base", "Apps"),
            "/settings": pgettext("base", "Settings"),
            "/profile": pgettext("base", "My profile"),
            "/support": pgettext("base", "Support"),
        }
        if ctx.has(ADMINISTER_HUB):
            screens["/system"] = pgettext("base", "System")
        if ctx.has(queries.files.VIEW_FILES):
            screens["/files"] = pgettext("base", "Files")
        screens.update(
            (tab.path, str(tab.label).replace(" · ", " › "))
            for tab in platform_screens.SCREENS
            if "#" in tab.path and ctx.has(tab.permission)
        )
        for config in apps.values():
            for nav in getattr(config, "navigation", []) or []:
                screens.setdefault(nav.path, f"{config.verbose_name} › {nav.label}")
    return screens


def _assistant_read(ctx: OperationContext, name: str) -> dict | None:
    """``name``'s answer for the person (a read of base), or ``None`` when it fails: never made up."""
    op = get_operation(name)
    try:
        return op(ctx, op.input()).model_dump(mode="json")
    except OperationError:
        return None


def _assistant_words(content) -> str:
    """The words of a person's message, to choose its tools: a message that brings files comes as a list of parts,
    and only its text parts are words."""
    if isinstance(content, str):
        return content
    parts = content if isinstance(content, list) else []
    texts = (part.get("text", "") for part in parts if isinstance(part, dict) and part.get("type") == "text")
    return "\n".join(str(text) for text in texts)


def _assistant_asked(still_open: list[dict]) -> list[str]:
    """What the person wrote in the request still open (``_assistant_opened``), message by message. A file alone says
    nothing: the words written before it still count."""
    return [
        words
        for message in still_open
        if message.get("role") == "user" and (words := _assistant_words(message.get("content")))
    ]


def _assistant_opened(messages: list[dict], tools: dict) -> int:
    """Where the request still open starts: after the model last asked for a write, which closes what it was asked for,
    and never after the person's second-to-last message. The answers to the assistant's questions about a request name
    none of its tools («no tiene código, ponle tú uno»), so its first words must still count."""
    closed = max((at for at, message in enumerate(messages) if _asks_for_a_write(message, tools)), default=-1)
    said = [
        at
        for at, message in enumerate(messages)
        if message.get("role") == "user" and _assistant_words(message.get("content"))
    ]
    return min(closed + 1, said[-2]) if len(said) >= 2 else 0


def _asks_for_a_write(message: dict, tools: dict) -> bool:
    """Whether ``message`` is the model's asking for a write among ``tools``."""
    names = (function.get("name") for function in _functions(message))
    return any((op := shared.operation_of(str(name), tools)) is not None and op.kind == "command" for name in names)


def _functions(message: dict) -> list[dict]:
    """The tools the model asked for in ``message``, as the gateway wrote each: its ``name`` and ``arguments``."""
    calls = message.get("tool_calls") if message.get("role") == "assistant" else None
    asked = (call.get("function") for call in calls if isinstance(call, dict)) if isinstance(calls, list) else ()
    return [function for function in asked if isinstance(function, dict)]


def _assistant_ran(ctx: OperationContext, tools: dict, call, outcome: "shared.ToolOutcome") -> dict:
    """What ran, or was refused, by its name: a write this person was not offered is named too. Named as its card
    names it: an app by its name, the platform by its screen; a failure says why."""
    op = shared.operation_of(call.name, tools) or shared.named(call.name)
    if op is None:
        named = {"name": call.name, "app": "", "app_name": "", "screen": "", "kind": ""}
    else:
        with translation.override(ctx.language):
            app_name = cards.app_name(op)
        screen = cards.screen(op)
        named = {"name": op.name, "app": op.app_label, "app_name": app_name, "screen": screen, "kind": op.kind}
    reason = assistant.failure_reason.reason(op, outcome, ctx.language)
    ran = {"call_id": call.call_id, **named, "outcome": outcome.outcome, "code": outcome.code, "reason": reason}
    return {**ran, **assistant.handed_files.receipt(outcome)}


def _assistant_receipt(ctx: OperationContext, tools: dict, call, outcome: "shared.ToolOutcome", *, answered: bool) -> list:
    """The receipt of ``call``, or none for a write the Hub refused before its card: the person was never asked, and
    the model hears why and corrects it. A write the person answered says how it ended, and a read always does."""
    op = shared.operation_of(call.name, tools)
    if op is not None and op.kind == "command" and outcome.outcome == "error" and not answered:
        return []
    return [_assistant_ran(ctx, tools, call, outcome)]


@dataclasses.dataclass(frozen=True)
class _Calls:
    """What the calls of a turn run among: the person's tools and the files they attached, each by its name."""

    tools: dict
    files: dict[str, str]


def _assistant_answer(ctx, calls: _Calls, call, decision, *, stopped: bool):
    """Run one pending ``call`` (a read alone; a write with the person's yes, ``_assistant_write``) → ``(outcome,
    card, shown)``. What it gives the model tells its hours on the business's clock, the one the instructions name,
    never in UTC, and its amounts in their currency (``assistant.tools.run``)."""
    op = shared.operation_of(call.name, calls.tools)
    if op is None:
        return shared.refusal("refused", "not_available", NOT_AVAILABLE), None, ""
    if stopped:
        return shared.stopped(), None, ""
    taken = assistant.arguments.taken(op, call.arguments)
    call = call.model_copy(update={"arguments": assistant.screen_words.given_as_codes(ctx, op, taken)})
    try:
        arguments = None if op.kind == "query" else json.loads(call.arguments or "{}")
    except ValueError:
        arguments = None
    if not isinstance(arguments, dict):
        return assistant.handed_files.run(ctx, op, call.arguments), None, ""
    return _assistant_write(ctx, op, call, decision, calls.files)


def _assistant_given(ctx, op, arguments: dict, files: dict[str, str]):
    """``(on_card, given, None)``: what a write's card shows and checks, the model's data with each file inside a list
    given whole, and what the write runs with, every file they name given (``attachments``); or ``(None, None,
    refusal)``: data the write would refuse, or a file not attached."""
    on_card, refused = attachments.in_lists(op, arguments, files, ctx.language)
    if refused is None:
        refused = shared.invalid_arguments(op, on_card)
    if refused is not None:
        return None, None, refused
    given, refused = attachments.with_files(op, on_card, files, ctx.language)
    return on_card, given, refused


def _assistant_write(ctx, op, call, decision, files: dict[str, str]):
    """A write's ``(outcome, card, shown)``: the card when it still waits for its answer, with what it will do when its
    app declares a preview (BASE-F98), and the fingerprint of what it shows (``shown``, ``cards.fingerprint``);
    one that cannot be read is the write's outcome, and no card is shown. Neither is one for data the write would
    refuse: the model hears which (``invalid_payload``) and asks again with them corrected; nor for an edit that names
    nothing to change (``assistant.edits``), once its check has found the record. The yes is for the card it
    answers (hub#1208): drawn again, a card that no longer shows what ``call.shown`` says — a record found by its name is
    another, a name or what it will do changed — runs nothing and is shown anew; a «no» or a word typed wrong never
    needs it. The card shows the model's data, a file by the name it was attached with (one inside a list, by the name
    its item gives it); the write runs with the file.
    Once answered, the model hears how the data an edit sent stood and stand (``assistant.edits.heard``)."""
    arguments = json.loads(call.arguments or "{}")
    on_card, given, refused = _assistant_given(ctx, op, arguments, files)
    if refused is not None:
        return refused, None, ""
    found: list = []
    card = cards.card(op, on_card, ctx.language, ctx, found=found)
    answered = decision is not None and decision.call_id == call.call_id
    if card["blocked"] and not answered:
        return None, card, ""
    before = assistant.edits.as_it_stands(ctx, op, arguments) if answered else None
    declined = shared.declined(card, decision) if answered else None
    if declined is not None:
        return assistant.edits.heard(op, arguments, before, declined), None, ""
    failure, preview = cards.preview(ctx, op, given, found=found)
    failure = failure or assistant.edits.unchanged(op, arguments)
    if failure is not None:
        return failure, None, ""
    drawn = {**card, "preview": preview}
    shown = cards.fingerprint(drawn, found)
    if not answered or call.shown != shown:
        return None, drawn, shown
    ran = assistant.tools.run(_assistant_approved(ctx, op, call.arguments), op, json.dumps(given))
    return assistant.edits.heard(op, arguments, before, ran), None, ""


def _assistant_approved(ctx: OperationContext, op, arguments: str) -> OperationContext:
    """Who runs a write the person said yes to: the person. When they may not and a manager may approve it
    (``approvals.asks_a_manager``), the turn asks as the screen does — ``requires_elevation`` for this very request —
    and, repeated with the pass, runs it with that one permission more; the pass is spent in the write's own transaction
    (``base.approval_spend``), so a write that fails leaves it unspent and one that ran cannot run twice. The question
    says the figures of that write, read from its ``arguments`` as the command validates them."""
    request = getattr(ctx, "request", None)
    if request is None or not approval_rules.asks_a_manager(ctx, op):
        return ctx
    asked = approval_rules.fingerprint(request, ctx.scope.key)
    figures = approval_rules.figures_from(op, arguments)
    token = request.headers.get(approval_rules.HEADER, "")
    if not token.startswith(approval_rules.TOKEN_PREFIX):
        raise approval_rules.refusal(op.name, asked, figures, ctx.scope)
    request.approved = approval_rules.Approved(
        operation=op.name, permission=op.permission, token=token, fingerprint=asked, figures=figures
    )
    return dataclasses.replace(ctx, permissions=frozenset(ctx.permissions) | {op.permission})


@operation(
    "base.assistant.turn",
    kind="command",
    permission=VIEW_HOME,
    input=AssistantTurnIn,
    output=AssistantTurnOut,
    ai={"description": "Not an assistant tool (the assistant's own turn: the person writes it in its panel)."},
)
def assistant_turn(ctx: OperationContext, data: AssistantTurnIn) -> dict:
    """A turn of the Hub's assistant made ready: the reads the model asked for run as the
    person; a write shows its card and runs only with the person's yes (``decision``; «Cancel all» = ``stop``), and
    only on what that card showed (hub#1208: the call it waits on goes back with its ``shown``); a tool this person
    was not offered never runs. Then what goes to the gateway: the tools of what was asked, by relevance, then the ones
    the open page offers (``assistant.page_tools``: the page does their calls, never the Hub), and the instructions (with
    the person's role and the writes a manager must approve, hub#585; with the checklist, read again, in ``setup``), and
    the manual of the app it is about to use in the conversation (``_assistant_manual``). The round that reaches
    ``shared.MAX_ROUNDS`` offers no tool, so the model answers with what was done and what is left; a tool it asks for
    anyway runs nothing (``_assistant_late``), and if it still asks for one after hearing so, the turn
    goes no further (``stop``)."""
    assistant.server_chat.require()
    if ctx.actor is None:
        raise Unauthorized(gettext("Sign in to talk to the assistant."))
    tools = assistant.tools.catalog(ctx)
    # The assistant's own search of the person's tools runs as one of them, but never ranks among them.
    runs = {**tools, assistant.relevance.FIND_TOOLS: get_operation(assistant.relevance.FIND_TOOLS)}
    calls = _Calls(tools=runs, files=attachments.attached(data.messages))
    append = _assistant_late(data.messages, data.pending)
    pending = [] if append else list(data.pending)
    decision = data.decision
    stopped = False
    executed: list[dict] = []
    card = None
    while pending:
        call = pending[0]
        outcome, card, shown = _assistant_answer(ctx, calls, call, decision, stopped=stopped)
        if outcome is None:
            # The call its card waits on goes back with what the card showed: the yes comes with it (hub#1208).
            pending[0] = call.model_copy(update={"shown": shown})
            break
        answered = decision is not None and decision.call_id == call.call_id
        if answered:
            stopped = decision.stop
            decision = None
        append.append({"role": "tool", "tool_call_id": call.call_id, "content": outcome.content})
        executed += _assistant_receipt(ctx, runs, call, outcome, answered=answered)
        pending.pop(0)
    still_open = data.messages[_assistant_opened(data.messages, tools) :]
    business = _assistant_read(ctx, "base.business.get") or {}
    if card is not None:
        # The card paints an amount (its schema's ``money`` mark) in the business's currency, with its decimals.
        currency = business.get("currency") or "EUR"
        card["money"] = {"currency": currency, "decimals": business.get("currency_decimals", 2)}
    rounds = shared.rounds(data.messages)
    last = rounds >= shared.MAX_ROUNDS
    with _assistant_switched(ctx, executed) as switched:
        tools = assistant.tools.catalog(ctx) if switched else tools
        share = assistant.page_tools.share(data.page_tools, last=last)
        offered, unavailable = _assistant_offer(ctx, tools, still_open, share=share, switched=switched)
        append, offered, manual = _assistant_manual(ctx, tools, data, append, offered)
        on_page = assistant.page_tools.offered(data.page_tools, last=last)
        said = _assistant_said([*unavailable, *manual], on_page, last)
        text = _assistant_instructions(ctx, business, offered, setup=data.setup, said=said)
    stop = "assistant.too_many_steps" if rounds > shared.MAX_ROUNDS + 1 else ""
    return {
        # A file for a tool goes to the gateway by its name alone: the model never reads it.
        "messages": assistant.page_tools.with_now(
            attachments.for_gateway([*data.messages, *append]), data.page_now
        ),
        "append": append,
        "executed": executed,
        "confirm": card,
        "pending": [p.model_dump() for p in pending],
        "tools": [shared.tool_spec(op) for op in offered] + on_page,
        "instructions": text,
        "continuation": data.continuation,
        "stop": stop,
        "approvable": _needs_approval(ctx, offered),
    }


def _assistant_late(messages: list[dict], pending: list) -> list[dict]:
    """What the model hears of the tools it asked for past the request's last round, the one that offered it none: they
    run nothing and show no card, nor a receipt (the person saw nothing), so it answers with what was done and what is
    left. None within the request's rounds."""
    if shared.rounds(messages) <= shared.MAX_ROUNDS:
        return []
    told = shared.refusal("refused", "base.assistant_out_of_steps", OUT_OF_STEPS).content
    return [{"role": "tool", "tool_call_id": call.call_id, "content": told} for call in pending]


@contextlib.contextmanager
def _assistant_switched(ctx: OperationContext, executed: list[dict]) -> Iterator[bool]:
    """Whether a write of this turn asked to turn an app on or off (``assistant.apps_not_on.SWITCHES``): then the round
    that follows reads the apps on from their rows, not committed yet, where the cache still keeps what was before
    (``activation.changing``), so an app just turned on brings its tools to what was asked."""
    if not any(ran["name"] in assistant.apps_not_on.SWITCHES for ran in executed):
        yield False
        return
    with activation.changing(ctx.scope.key):
        yield True


def _assistant_offer(ctx: OperationContext, tools: dict, still_open: list, *, share: str, switched: bool) -> tuple:
    """What the round offers: the tools of what was asked in the request still open, by relevance, as the ``share`` of
    the Hub's beside the open page's says (``assistant.page_tools``), with the switch for the apps not on it names; and
    what the model hears of what was asked that the person cannot do here: those apps (``assistant.apps_not_on``), none
    of them right after an app went on or off (``switched``: what is on was just decided), and the actions their role
    does not let them do (``assistant.not_theirs``), beside the page's tools only those the model searched for. Nothing
    when the round offers none of the Hub's."""
    if share == assistant.page_tools.NONE:
        return [], []
    words = _assistant_asked(still_open)
    # The tasks the model searched the person's tools for in the request still open (``base.assistant.find_tools``), and
    # the tools it has called in it, which those searches never take out.
    searched = shared.searched(still_open, get_operation(assistant.relevance.FIND_TOOLS))
    off = [] if switched else assistant.apps_not_on.named(ctx, words, searched)
    # The read of a manual is beside every other tool while one is at hand, so it takes no place from them.
    called = [name for name in shared.called(still_open, tools) if name != assistant.app_manual.HELP]
    offered = assistant.relevance.relevant(tools, words, ctx.language, searched=searched, called=called)
    beside = share == assistant.page_tools.BESIDE
    if beside:
        offered = assistant.page_tools.beside(offered, tools, searched, ctx.language)
    # Beside the page's tools, what the person asks is for that screen: only what the model searched for names actions.
    refused = assistant.not_theirs.named(ctx, tools, [] if beside else words, searched)
    said = [assistant.apps_not_on.said(ctx, off), assistant.not_theirs.said(ctx, refused)]
    return assistant.apps_not_on.with_switch(offered, tools, off), [block for block in said if block]


def _assistant_manual(
    ctx: OperationContext, tools: dict, data: AssistantTurnIn, append: list[dict], offered: list
) -> tuple[list[dict], list, list[str]]:
    """What the turn adds to the conversation (``append``), what it offers and what its instructions say, with the
    manual of the app the model is about to use (``assistant.app_manual``): beside the results of its calls or, when the
    person has just written, on its own. Beside an open page's tools, what the person writes is for that page and
    brings none. Nothing in a round that offers none of the Hub's tools."""
    if not offered:
        return append, offered, []
    manual = assistant.app_manual
    calls = {call.call_id: call.name for call in data.pending}
    append = manual.with_results(ctx, tools, data.messages, append, calls)
    if not data.page_tools:
        said = "\n".join(_assistant_asked(data.messages[_assistant_opened(data.messages, tools) :]))
        app = manual.asked_for(tools, offered, said, ctx.language)
        append += manual.opening(ctx, [*data.messages, *append], app)
    messages = [*data.messages, *append]
    rule = [assistant.prompt.READ_THE_TASK] if manual.read_in(messages) else []
    return append, manual.with_read(offered, tools, messages), rule


def _assistant_said(unavailable: list[str], on_page: list[dict], last: bool) -> list[str]:
    """What a round's instructions say of it: what was asked that the person cannot do here, the open page's tools and,
    on the last round of the request, the one that offers no tool, ``LAST_ROUND``."""
    return [*unavailable, *assistant.page_tools.said(on_page), *([LAST_ROUND] if last else [])]


def _needs_approval(ctx: OperationContext, offered: list) -> list[str]:
    """The writes of ``offered`` this person runs only with a manager's approval: what is offered without its permission
    is a write a manager may approve (``assistant.tools.catalog``)."""
    return [op.name for op in offered if not ctx.has(op.permission)]


def _assistant_instructions(
    ctx: OperationContext, business: dict, offered: list, *, setup: bool, said: list[str]
) -> str:
    """The model's instructions for this round, with what it knows of the business (``assistant.business_facts``):
    to search before it says something cannot be done when the round offers the search (``prompt.SEARCH_FIRST``), what is
    ``said`` of this round (``_assistant_said``), the checklist, read again, in ``setup``, and last of all the language of
    everything it writes (``prompt.language_rule``)."""
    apps = assistant.tools.active_apps(ctx.scope)
    held = queries.roles.signed_in_role_held(ctx)
    screens = linkable_screens(ctx, apps)
    text = assistant.prompt.instructions(
        language=ctx.language,
        currency=business.get("currency") or "EUR",
        decimals=business.get("currency_decimals", 2),
        business=business.get("name") or "",
        screens=screens,
        # The role of their invitation, unless one the business made rules over it (hub#585).
        role=held.invitation if held and held.own is None else "",
        approvable=_needs_approval(ctx, offered),
    )
    if held and held.own:
        text += "\n" + assistant.prompt.own_role(held.own.name, held.invitation, ctx.language)
    if any(op.name == assistant.relevance.FIND_TOOLS for op in offered):
        text += "\n" + assistant.prompt.SEARCH_FIRST
    if never := assistant.not_from_chat.said(ctx, screens):
        text += "\n\n" + never
    text += "\n\n" + assistant.business_facts.block(ctx, business, apps, now=timezone.now())
    for block in said:
        text += "\n\n" + block
    if setup:
        text += "\n\n" + assistant.prompt.setup_block(_assistant_read(ctx, "base.setup.status"), ctx.language)
    return text + "\n\n" + assistant.prompt.language_rule(ctx.language)


def _gateway_failure(code: str, message: str) -> OperationError:
    """erplora.com did not do it (unreachable, down, refused): a 503 the panel says in its own words."""
    return OperationError(message, code=code, status=503)


@operation(
    "base.assistant.report",
    kind="command",
    permission=VIEW_HOME,
    input=AssistantReportIn,
    output=AssistantReportOut,
    ai={"description": "Not an assistant tool (the person reports an answer of the assistant from its panel)."},
    # It waits on erplora.com: no transaction holds the hub's connection meanwhile.
    database=False,
)
def assistant_report(ctx: OperationContext, data: AssistantReportIn) -> dict:
    """Send erplora.com's team an answer the person reports, with the question that led to it."""
    try:
        return assistant.gateway.report(ctx.scope, **data.model_dump())
    except assistant.gateway.GatewayError:
        raise _gateway_failure(
            "base.assistant_report_not_sent", gettext("The report could not be sent: try again in a moment.")
        ) from None
