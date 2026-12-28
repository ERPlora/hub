"""The business's apps that are not on that a request names (``named``), what the model hears of them (``said``) and
the switch a turn offers for them (``with_switch``).

A turn offers only the tools of the apps on (``base.assistant.tools.catalog``), so the model never knew that an app off
did what was asked: it said it could not, or did something else with the tools it had. An app not on is named when the
person's words, or the model's searches, say its name (``_names``) and it has a tool among the places a turn gives with
every app on: as ``base.app.get`` reads it (its name, its state and what it is for), best first and ``NAMED`` at most.
Whoever may turn apps on is offered ``base.app.enable``, whose card asks before it does. Its own tools stay out until it
is on. What the apps on do names none: «¿cuántos servicios tengo?» says no app off, though one of their tools may rank
among those places. An app off whose whole name the person said goes with the apps on whose names, or the sections of
their menus, have that whole name too (``_sharing``), and the model asks which one they mean: «Reservas» is Reservations
and part of Online booking's name; «Horarios» is Schedules and a section of Staff's menu.
"""

from collections.abc import Iterable
from functools import cache

from django.apps import apps as django_apps
from django.utils import translation
from live.assistant import stems, tool_name
from live.context import OperationContext
from live.operations import Operation, get

from base import home
from base.assistant import relevance, tools, who_can

#: The apps not on a turn names at most: the ones whose tools rank first say which does it, and each one more is
#: tokens in every call of the request.
NAMED = 3
ENABLE = "base.app.enable"
#: The writes that turn an app on or off: once one runs, the round that follows offers the tools of the apps on then.
SWITCHES = frozenset({ENABLE, "base.app.disable", "base.app.retry"})

HEADER = "Apps not on whose tools would do what was asked (their tools are yours only once the app is on):"
DOES_IT = (
    "If one of them does what was asked, say that app does it, what it is for and its state, and never try it with "
    "another tool, even one that seems near."
)
SHARES = " «{name}» ({state}) shares its name: {summary}"
ASK_WHICH = " If what they ask fits both, ask which one they mean before any tool, naming both with what each is for."
TURN_ON = (
    f" Off: in the answer that says so, turn it on with `{tool_name(ENABLE)}`: its card is where the person says yes,"
    " never a question in your text; once it is on, go on with what they asked. Blocked: a paid app the business"
    " has no right to, bought on erplora.com. Creating: on in a moment. Failed: it is tried again in Apps."
)
ASK_WHO_RUNS_IT = " It is turned on in Apps by {who}."


def named(ctx: OperationContext, texts: Iterable[str], searched: Iterable[str]) -> list[dict]:
    """The apps not on whose name ``texts`` or the model's ``searched`` tasks say, with a tool among a turn's places for
    them against what ``ctx``'s person would hold with every app on: best first and ``NAMED`` at most, as
    ``base.app.get`` reads each, with the apps on that share the name ``texts`` say whole (``sharing``). None when no
    app off is said."""
    texts, searched = list(texts), list(searched)
    said = set().union(*(stems(text) for text in texts))
    words = said.union(*(stems(text) for text in searched))
    on = tools.active_apps(ctx.scope)
    shown = {config.label for config in home.shown_modules.shown_modules()}
    not_on = shown - set(on)
    called = {label for label in not_on if not words.isdisjoint(_names(label, ctx.language))}
    if not called:
        return []
    every = tools.catalog(ctx, active_labels={*on, *not_on})
    ranked = relevance.relevant(every, texts, ctx.language, searched=searched)
    labels = list(dict.fromkeys(op.app_label for op in ranked if op.app_label in called))[:NAMED]
    return [{**_read(ctx, label), "sharing": _sharing(ctx, label, shown & set(on), said)} for label in labels]


def _read(ctx: OperationContext, label: str) -> dict:
    read = get("base.app.get")
    return read(ctx, read.input(app=label)).model_dump(mode="json")


def _sharing(ctx: OperationContext, label: str, on: set[str], said: set[str]) -> list[dict]:
    """The apps ``on`` whose name, or a section of their menu the person may open, has the whole of app ``label``'s
    name, which ``said`` says whole: as ``base.app.get`` reads each, named as the first that has it. Not one whose
    longer name ``said`` says whole («reservas online»), nor one that has only a part of ``label``'s («reservas online»
    is not «Reservas»; «bandeja de correo» is not «Bandeja de WhatsApp»)."""
    name = _names(label, ctx.language)
    if not name <= said:
        return []
    sharing = []
    for other in sorted(on):
        titles = [(title, words) for title, words, permission in _titles(other, ctx.language)
                  if not permission or ctx.has(permission)]
        if any(name < words <= said for _, words in titles):
            continue
        fit = [title for title, words in titles if name <= words]
        if fit:
            sharing.append({**_read(ctx, other), "name": fit[0]})
    return sharing


@cache
def _titles(label: str, language: str) -> tuple[tuple[str, frozenset[str], str], ...]:
    """App ``label``'s name and each section of its menu as «App › Section», with their stems and the permission that
    opens the section, in ``language``."""
    config = django_apps.get_app_config(label)
    with translation.override(language):
        app = str(config.verbose_name)
        sections = [(f"{app} › {nav.label}", frozenset(stems(str(nav.label))), nav.permission or "")
                    for nav in getattr(config, "navigation", None) or []]
    return ((app, _names(label, language), ""), *sections)


@cache
def _names(label: str, language: str) -> frozenset[str]:
    """The stems of app ``label``'s name in ``language``, as the person's menu says it: compared with the words as they
    are said, never with what they also mean («precio» is no Price Lists; «reservas» is Reservations)."""
    with translation.override(language):
        return frozenset(stems(str(django_apps.get_app_config(label).verbose_name)))


def said(ctx: OperationContext, apps: list[dict]) -> str:
    """The lines of the instructions on ``apps`` (``named``), each with its state and what it is for, and what the model
    does with them: whoever may turn apps on (``base.app.enable``'s permission) is offered it, anyone else is told who
    does. Nothing when there are none."""
    if not apps:
        return ""
    lines = [HEADER, *(_line(app) for app in apps)]
    if ctx.has(get(ENABLE).permission):
        return "\n".join([*lines, DOES_IT + TURN_ON])
    return "\n".join([*lines, DOES_IT + ASK_WHO_RUNS_IT.format(who=who_can.who_runs_it(ctx.language))])


def _line(app: dict) -> str:
    """An app named, with the apps on that share its name and the question that tells them apart."""
    sharing = "".join(SHARES.format(**other) for other in app["sharing"])
    return f"- «{app['name']}» ({app['state']}): {app['summary']}{sharing}{ASK_WHICH if sharing else ''}"


def with_switch(offered: list[Operation], person: dict[str, Operation], apps: list[dict]) -> list[Operation]:
    """``offered`` with ``base.app.enable`` before the search of the rest, its last, when one of ``apps`` is off, the
    person may turn it on (it is in ``person``, their catalogue) and the turn does not offer it already: every tool
    offered keeps its place."""
    if not offered or ENABLE not in person or any(op.name == ENABLE for op in offered):
        return offered
    if not any(app["state"] == "off" for app in apps):
        return offered
    return [*offered[:-1], person[ENABLE], offered[-1]]
