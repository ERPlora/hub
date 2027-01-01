"""Turning a business's modules on and off, and the plan's limit on them.

The rules, without the database: ``base.services`` (``base.app.enable``, ``base.app.disable``) and ``base.queries``
(``base.app.list``, ``base.session.me``) read and write the rows, ``base.models.activation.AppActivation``.

- A module (``kind = "app"``) is ``on`` or ``off`` in a hub. In a hub with its own database its tables are made the
  first time it is turned on: meanwhile it is ``creating`` and, if making them failed, ``failed`` (tried
  again). Both are **wanted** on: the closure by ``requires``, the plan's limit and what goes off count them as on; only
  ``on`` is active (its operations, the relay, the menu). It is **chosen** when the business turned it on itself; what
  the closure by ``requires`` brought along with it is not, and goes off again with the last chosen module on that
  needs it (Odoo's «an app with its dependencies»).
- **The baseline**: a hub without rows has every module off. The business turns on what it
  uses, one by one in Apps or all of a blueprint's at once (``base.blueprint.import`` turns them on, then loads); a
  module without its row is off. The first change writes every module down
  (``base.services``), so two changes at once have rows to lock.
- **What a business is born with**: its sign-up writes every module down, off but
  the apps its country requires that say the platform may turn them on by itself (:func:`born_on`: Taxes, in every
  country), on with what they need and none chosen (:func:`born`), a demo too. Never one that binds the business to a
  tax authority (VeriFactu): its owner turns it on, asked by the Home. A template or a copy turns on its modules as
  Apps does, each one chosen but :func:`born_on`'s, which come along (``base.blueprint.import``).
- **Every module on** (:func:`every_on`), its roots chosen: the local hubs ``a`` and ``b`` are seeded with it, and a
  scope that is no business's always has it (:func:`is_platform`); how ERPlora's own hub starts, :func:`platform_states`.
- **The plan's limit**: the SaaS's photo carries ``plan.max_apps`` (0, no key or a cap the store never reaches: no
  limit), how many modules the business may *choose*; not the ones brought along nor the platform's own (``takes_plan_place``
  = False: the Agent). A photo with a lower limit (a plan lowered) turns nothing off: it only refuses turning on one more.
- **An app's refusal**: a module may refuse to go off (VeriFactu once on in Spain, VERIFACTU-F32) by defining
  ``can_disable(self, ctx) -> str | None`` on its ``LiveAppConfig``, and to go on (VeriFactu outside Spain,
  VERIFACTU-F01) by defining ``can_enable`` alike: the reason, in the person's language, or ``None``. Each runs in the
  transaction of ``base.app.disable`` or ``base.app.enable``, and when ``base.app.list`` says it beforehand, in the
  language of who asks (``ctx.language``), so a hook that only calls ``gettext`` already answers in it.

What is off is also out of everything that asks which apps are on (``base.apps_on.active_apps``): its operations answer
404 ``app_inactive`` (``base.entitlement.operation_database``), the relay and the Home leave it out and the menu does
not list it. Its tables are never dropped: turned on again, it has its data.

**What the router asks** (:func:`has_tables`, ``base.tenancy.router``, on every query of a hub's model): whether a module
has its tables in a hub's own database, from the row the context holds (``Hub.schema_apps``, read when the context
opened), so what a business has costs no call; only what that row does not list is asked of control's row through the
cache. Tables are never dropped: a row that lists a module is right however old it is, one that does not may be behind.
"""

import datetime as dt
import logging
from collections.abc import Iterable, Iterator, Mapping
from contextlib import contextmanager, nullcontext
from contextvars import ContextVar
from dataclasses import dataclass
from typing import Any

from django.core.cache import cache
from django.utils import translation
from django.utils.translation import gettext_lazy
from live.context import Scope
from live.meta import module_configs

from base import platform_hub
from base.business import country_name, country_or_market
from base.tenancy.context import HUB_SCOPE_KIND, current_hub

logger = logging.getLogger(__name__)

ON = "on"
OFF = "off"
#: Its tables being made in the hub's own database (the worker's ``ensure_schema``), and making them failed.
CREATING = "creating"
FAILED = "failed"
STATES = (ON, OFF, CREATING, FAILED)
#: What the business wants on: on, or on its way (its tables being made, or tried again after failing).
WANTED = frozenset({ON, CREATING, FAILED})
#: How long an app may wait for its tables before the alarm goes off.
STUCK_AFTER = dt.timedelta(minutes=10)

#: The modules off in a business, kept in Django's cache (Valkey in production, only as a cache) per host: the gate
#: of every operation of a module, the relay and the menu ask it, and the rows are read once per business. A change
#: forgets it at its COMMIT (:func:`forget`), so every process sees it at once; the timeout is only a safety net.
OFF_APPS_CACHE = "base.apps_off:"
OFF_APPS_TTL = 60
#: Beside them, the modules being ``creating``: what the session tells «activating». Kept, read and forgotten with the
#: apps off. One call per key: they hash to different slots of the Valkey cluster, which refuses a call on both (``base.cache``).
CREATING_APPS_CACHE = "base.apps_creating:"
#: The modules whose tables a hub's own database has, as control's row says (``Hub.schema_apps``), kept and forgotten with
#: them: what is refused is read from control once a minute at most. Behind, it can only say «not yet».
CREATED_APPS_CACHE = "base.apps_created:"
#: What the migrator always notes of a database it confirmed: a row without it knows nothing of what that database has.
CONFIRMED_BY = "base"

#: The hosts whose rows the running change wrote and has not committed yet: what it reads of them is never kept.
_changing: ContextVar[frozenset[str]] = ContextVar("base_activation_changing", default=frozenset())

#: The hooks a module refuses by (:func:`refusals`): to go off, and to go on.
CAN_DISABLE = "can_disable"
CAN_ENABLE = "can_enable"
#: Base's own reason not to turn off a module the business must have on in its country (:func:`mandatory_on`,
#: hub#997), when the module gives none of its own.
MANDATORY_OFF = gettext_lazy("%(app)s is mandatory for businesses in %(country)s: it can't be turned off.")

#: ``{label: what it requires}``, a module's direct ``requires`` (acyclic: ``live.checks``).
Graph = Mapping[str, Iterable[str]]


@dataclass(frozen=True)
class Activation:
    """A module's state in one hub, and whether the business chose it."""

    state: str
    chosen: bool

    @property
    def on(self) -> bool:
        """Active: its tables are made and the business has it on."""
        return self.state == ON

    @property
    def wanted(self) -> bool:
        """The business wants it on: on, or its tables still being made (``creating``, ``failed``)."""
        return self.state in WANTED


OFF_ROW = Activation(OFF, False)


def module_graph(configs: Iterable[Any] | None = None) -> dict[str, tuple[str, ...]]:
    """Every module of the deployment with what it requires, in the order of ``INSTALLED_APPS``."""
    return {
        config.label: tuple(getattr(config, "requires", ()) or ())
        for config in (module_configs() if configs is None else configs)
    }


def needs(labels: Iterable[str], graph: Graph) -> set[str]:
    """What ``labels`` require, transitively, without ``labels`` themselves (unless one needs another)."""
    found: set[str] = set()
    pending = [required for label in labels for required in graph[label]]
    while pending:
        label = pending.pop()
        if label not in found:
            found.add(label)
            pending.extend(graph[label])
    return found


def in_requires_order(labels: Iterable[str], graph: Graph) -> list[str]:
    """``labels``, each once, each after those of them it requires, directly or not, and otherwise in their order: what
    is brought back from a separate copy goes so, and a record finds what it points at (hub#1284). One ``graph`` does
    not know (a platform app) requires none."""
    asked = list(dict.fromkeys(labels))
    below = {label: needs([label], graph) if label in graph else set() for label in asked}
    ordered: list[str] = []

    def place(label: str) -> None:
        if label not in ordered:
            for required in asked:
                if required in below[label]:
                    place(required)
            ordered.append(label)

    for label in asked:
        place(label)
    return ordered


def roots(on: Iterable[str], graph: Graph) -> frozenset[str]:
    """The modules of ``on`` that no other module of ``on`` needs, directly or not."""
    on = set(on)
    needed = {label for module in on for label in needs([module], graph) if label != module}
    return frozenset(on - needed)


def template(apps: Iterable[str], graph: Graph) -> dict[str, Activation]:
    """A hub that turns on ``apps`` (closed by ``requires``) and nothing else: ``apps`` on, their roots chosen."""
    on = set(apps)
    chosen = roots(on, graph)
    return {label: Activation(ON, label in chosen) if label in on else OFF_ROW for label in graph}


def baseline(graph: Graph) -> dict[str, Activation]:
    """What a hub that never turned anything on or off has: every module off, none chosen."""
    return template((), graph)


def born_on(country: str, configs: Iterable[Any] | None = None) -> frozenset[str]:
    """The modules a business of ``country`` is born with on: those it must have on there, as each says in its
    ``mandatory`` (``base.home.mandatory_apps.mandatory_in``; without a country, Spain), that say the platform turns them on by itself
    (``platform_turns_on``: Taxes), never one that binds the business to a tax authority (VeriFactu)."""
    from base.home.mandatory_apps import MANDATORY_ATTRIBUTE, mandatory_in  # base.home reads the modules' declarations

    return frozenset(
        config.label
        for config in (module_configs() if configs is None else configs)
        if mandatory_in(config, country) and getattr(config, MANDATORY_ATTRIBUTE).get("platform_turns_on") is True
    )


def born_apps(country: str) -> frozenset[str]:
    """Every module a business of ``country`` is born with on: :func:`born_on` and what they need. Its sign-up makes
    their tables and turns them on (``base.tenancy.provision``); none of them makes the business's «Your apps»."""
    graph = module_graph()
    return frozenset(label for label, row in born(born_on(country), graph).items() if row.on)


def born(labels: Iterable[str], graph: Graph) -> dict[str, Activation]:
    """Every module's state in a business born with ``labels`` on (:func:`born_on`): they and what they need on, none
    chosen (the business chose none: they take nothing of the plan's limit); every other module off."""
    on = set(labels)
    on |= needs(on, graph)
    return {label: Activation(ON, False) if label in on else OFF_ROW for label in graph}


def every_on(graph: Graph) -> dict[str, Activation]:
    """Every module on, its roots chosen: the local hubs and a scope that is no business's."""
    return template(graph, graph)


def effective(rows: Mapping[str, Activation], graph: Graph) -> dict[str, Activation]:
    """Every module's state in a hub with ``rows``: the baseline without any; else its row, and off without one."""
    if not rows:
        return baseline(graph)
    return {label: rows.get(label, OFF_ROW) for label in graph}


def required_by(label: str, current: Mapping[str, Activation], graph: Graph) -> list[str]:
    """The modules wanted on that need ``label``, directly or through another one, sorted."""
    return sorted(
        other for other, row in current.items() if other != label and row.wanted and label in needs([other], graph)
    )


def enabling(label: str, current: Mapping[str, Activation], graph: Graph) -> dict[str, Activation]:
    """What turning ``label`` on changes: it, chosen, and what it needs that is off, on and not chosen; one that failed
    is turned on again, keeping whether it was chosen. ``{}`` when it is on, or being created, and chosen already.
    ``KeyError`` for a label that is no module. ``on`` here is what the business asks: a hub with its own database
    makes the tables of one not created yet first (``creating``, ``base.services``)."""
    graph[label]  # noqa: B018 - an unknown module is a programming error
    changes: dict[str, Activation] = {}
    if not (current[label].state in (ON, CREATING) and current[label].chosen):
        changes[label] = Activation(ON, True)
    for required in sorted(needs([label], graph) - {label}):
        row = current[required]
        if row.state in (OFF, FAILED):
            changes[required] = Activation(ON, row.chosen and row.state == FAILED)
    return changes


def disabling(
    label: str, current: Mapping[str, Activation], graph: Graph, kept: Iterable[str] = ()
) -> dict[str, Activation]:
    """What turning ``label`` off changes: it, and what came along with it (on, not chosen) that no module left on
    needs any more, but those of ``kept`` (:func:`mandatory_on`), which stay on; ``{}`` when it is off. ``ValueError``
    when a module on needs it: check :func:`required_by` first. A module being created (or that failed) is wanted on:
    it goes off as one on does, its tables kept."""
    if not current[label].wanted:
        return {}
    needed_by = required_by(label, current, graph)
    if needed_by:
        raise ValueError(f"{label!r} is needed by {', '.join(needed_by)}: they go off first.")
    off = {label}
    # One kept on stays wanted, and so does what it needs: ``staying`` below keeps it all.
    brought = needs([label], graph) - set(kept)
    changed = True
    while changed:
        changed = False
        staying = [other for other, row in current.items() if row.wanted and other not in off]
        needed = needs(staying, graph)
        for candidate in sorted(brought - off):
            row = current[candidate]
            if row.wanted and not row.chosen and candidate not in needed:
                off.add(candidate)
                changed = True
    return {other: OFF_ROW for other in [label, *sorted(off - {label})]}


def keeping_on(label: str, current: Mapping[str, Activation], graph: Graph, kept: Iterable[str] = ()) -> list[str]:
    """Whose refusal to go off keeps ``label`` on: the modules wanted on that need it (they would have to go off first)
    and itself; with none, itself and what would go off along with it (never one of ``kept``: :func:`disabling`)."""
    needed = required_by(label, current, graph)
    return [*needed, label] if needed else list(disabling(label, current, graph, kept))


def chosen_on(current: Mapping[str, Activation], *, among: Iterable[str] | None = None) -> int:
    """How many modules wanted on (or being made) the business chose, ``among`` those if given: what the plan's limit counts."""
    counted = set(current if among is None else among) - {one.label for one in module_configs() if not takes_a_place(one)}
    return sum(1 for label, row in current.items() if row.wanted and row.chosen and label in counted)


def takes_a_place(config: Any) -> bool:
    return getattr(config, "takes_plan_place", True)


def plan_limit(photo: Any, store: int) -> int | None:
    """The photo's ``plan.max_apps``, or ``None``: no limit (0, none, no count, or a cap the ``store``'s apps never reach)."""
    plan = photo.get("plan") if isinstance(photo, Mapping) else None
    limit = plan.get("max_apps") if isinstance(plan, Mapping) else None
    if not isinstance(limit, int) or isinstance(limit, bool) or not 0 < limit < store:
        return None
    return limit


def mandatory_on(current: Mapping[str, Activation], country: str, configs: Iterable[Any] | None = None) -> frozenset[str]:
    """The modules on in ``current`` that a business of ``country`` must have on (hub#997), as each says in its
    ``mandatory`` (``base.home.mandatory_apps.mandatory_in``; without a country, Spain): they never go off there, by themselves
    (:func:`refusals`) nor along with another (:func:`disabling`). One being set up, or that could not be, binds
    nothing yet: it can still be given up on."""
    from base.home.mandatory_apps import mandatory_in  # base.home reads the modules' declarations; this module is imported earlier

    return frozenset(
        config.label
        for config in (module_configs() if configs is None else configs)
        if config.label in current and current[config.label].on and mandatory_in(config, country)
    )


def refusals(  # noqa: PLR0913
    labels: Iterable[str],
    *,
    ctx: Any,
    hook: str = CAN_DISABLE,
    configs: Iterable[Any] | None = None,
    kept: Iterable[str] = (),
    country: str = "",
) -> dict[str, str]:
    """``{label: its reason}`` of those of ``labels`` whose ``hook`` (:data:`CAN_DISABLE`, :data:`CAN_ENABLE`) gives one,
    in the order of ``labels``. Each hook runs once, in the language of who asks: its reason is said in it, whatever the
    process runs in. To go off, one of ``kept`` (:func:`mandatory_on` of a business of ``country``) without a reason of
    its own gives base's (:data:`MANDATORY_OFF`)."""
    by_label = {config.label: config for config in (module_configs() if configs is None else configs)}
    language = getattr(ctx, "language", None)
    kept = set(kept) if hook == CAN_DISABLE else set()
    said: dict[str, str] = {}
    for label in labels:
        ask = getattr(by_label.get(label), hook, None)
        with translation.override(language) if language else nullcontext():
            reason = ask(ctx) if callable(ask) else None
            if not (isinstance(reason, str) and reason.strip()) and label in kept:
                reason = mandatory_off(by_label[label], country)
        if isinstance(reason, str) and reason.strip():
            said[label] = reason.strip()
    return said


def mandatory_off(config: Any, country: str) -> str:
    """Base's reason (:data:`MANDATORY_OFF`) why ``config``'s app, which a business of ``country`` must have on, never
    goes off there, in the language at work."""
    return MANDATORY_OFF % {
        "app": config.verbose_name,
        "country": country_name(country_or_market(country), translation.get_language()),
    }


def veto(
    labels: Iterable[str], *, ctx: Any, hook: str = CAN_DISABLE, configs: Iterable[Any] | None = None
) -> tuple[str, str] | None:
    """The first of ``labels`` that refuses by ``hook``, with its reason (:func:`refusals`); ``None`` when none does."""
    return next(iter(refusals(labels, ctx=ctx, hook=hook, configs=configs).items()), None)


def is_platform(scope: Scope) -> bool:
    """A scope that is no business's: every module is on in it."""
    return scope.kind != HUB_SCOPE_KIND


def states_of(scope: Scope) -> dict[str, Activation]:
    """Every module's state in ``scope``'s business, read from its rows (``base.queries.apps.app_activations``); in a
    scope that is no business's (:func:`is_platform`), every module on; in ERPlora's own hub, :func:`platform_states`."""
    graph = module_graph()
    if is_platform(scope):
        return every_on(graph)
    from base import queries  # base.queries imports this module

    rows = queries.apps.app_activations(scope.key)
    if platform_hub.is_platform_slug(scope.key):
        return platform_states(rows, graph, current_hub())
    return effective(rows, graph)


def platform_states(rows: Mapping[str, Activation], graph: Graph, hub: Any) -> dict[str, Activation]:
    """ERPlora's own hub's states with ``rows``: without any, every module of the store on (one out of it is off, as in
    any business); off, rows or not, one whose tables ``hub``'s database lacks (it came to the store later: its owner
    turns it on); what it issues ERPlora's invoices with (``ISSUING_APPS``) on, with its needs, whatever rows say."""
    from base.home.shown_modules import business_apps  # base.home reads the modules' declarations

    issuing = {*platform_hub.ISSUING_APPS, *needs(platform_hub.ISSUING_APPS, graph)}
    states = effective(rows, graph) if rows else template(business_apps(), graph)
    made = {label: row if not row.on or has_tables(hub, label) else OFF_ROW for label, row in states.items()}
    return {label: Activation(ON, False) if label in issuing and not row.wanted else row for label, row in made.items()}


def off_apps(scope: Scope) -> frozenset[str]:
    """The modules off in ``scope``'s business: what ``base.apps_on.active_apps`` and the operations leave out (those
    whose tables are still being made too: only ``on`` is active).

    From the cache when it has them; else read from the rows and kept, unless the running change wrote them (not
    committed yet). A cache that does not answer is logged and the rows are read: never a guess."""
    if is_platform(scope):
        return frozenset()
    return _kept(scope)[0]


def creating_apps(scope: Scope) -> frozenset[str]:
    """The modules whose tables ``scope``'s business is getting (``creating``), kept with :func:`off_apps`: the session
    tells them «activating». None in the platform, nor in a hub without a database of its own, where nothing is made
    later."""
    if is_platform(scope):
        return frozenset()
    return _kept(scope)[1]


def has_tables(hub: Any, label: str) -> bool:
    """Whether ``label``'s tables are in ``hub``'s own database, as far as control knows: only a module may lack them.

    What the row in hand lists has them, for free: this runs on every query. A row never confirmed (:data:`CONFIRMED_BY`:
    ``migrator.hubs_pass.is_behind`` says so too, and the next ``migrate_hubs`` confirms it) says nothing, and nothing is refused
    on it. Only what a confirmed row does not list goes on: it may be a row read before the tables were made, so it asks
    what control says now, through the cache."""
    recorded = hub.schema_apps or ()
    if label in recorded or CONFIRMED_BY not in recorded:
        return True
    if label not in module_graph():
        return True
    created = _created_apps(hub)
    return created is None or label in created


def _created_apps(hub: Any) -> frozenset[str] | None:
    """What control says now of ``hub``'s database, from the cache when it has it, else from its row (kept); ``None`` when
    it says nothing: no row or a row never confirmed. A cache that does not answer is logged and the row is read: never
    a guess."""
    key = CREATED_APPS_CACHE + hub.slug
    try:
        kept = cache.get(key)
    except Exception:
        logger.exception("base.activation.cache_unavailable: what %s has created is read from its row.", hub.slug)
        kept = None
    if isinstance(kept, list):
        return frozenset(kept)
    from base import services  # base.services imports this module
    from base.services import provisioning

    row = provisioning.registry_row(hub.pk)
    if row is None or CONFIRMED_BY not in (row.schema_apps or ()):
        return None
    created = services.apps.apps_created(row)
    try:
        cache.set(key, sorted(created), OFF_APPS_TTL)
    except Exception:
        logger.exception("base.activation.cache_unavailable: what %s has created was read and not kept.", hub.slug)
    return created


def _kept(scope: Scope) -> tuple[frozenset[str], frozenset[str]]:
    """``(off, creating)`` of ``scope``'s business, from the cache when it has both, else from its rows (kept, unless
    the running change wrote them)."""
    keys = (OFF_APPS_CACHE + scope.key, CREATING_APPS_CACHE + scope.key)
    changing = scope.key in _changing.get()
    if not changing:
        kept = _cached_many(keys)
        if kept is not None:
            return frozenset(kept[0]), frozenset(kept[1])
    states = states_of(scope)
    off = frozenset(label for label, row in states.items() if not row.on)
    creating = frozenset(label for label, row in states.items() if row.state == CREATING)
    if not changing:
        try:
            cache.set(keys[0], sorted(off), OFF_APPS_TTL)
            cache.set(keys[1], sorted(creating), OFF_APPS_TTL)
        except Exception:
            logger.exception("base.activation.cache_unavailable: the apps off of %s were read and not kept.", scope.key)
    return off, creating


@contextmanager
def changing(host: str) -> Iterator[None]:
    """Around a change of ``host``'s rows (``base.app.enable``/``disable``): what it reads of them is not kept."""
    token = _changing.set(_changing.get() | {host})
    try:
        yield
    finally:
        _changing.reset(token)


def forget(host: str) -> None:
    """Drop what is kept of ``host``'s apps from the cache: after the COMMIT of a change or the migrator's run
    (``migrator.schema.ensure_schema``), the next read sees it, in every process. A cache that does not answer is logged; what
    it kept ends with its timeout."""
    try:
        for key in (OFF_APPS_CACHE + host, CREATING_APPS_CACHE + host, CREATED_APPS_CACHE + host):
            cache.delete(key)
    except Exception:
        logger.exception("base.activation.cache_unavailable: the apps off of %s could not be forgotten.", host)


def _cached_many(keys: tuple[str, str]) -> tuple[list[str], list[str]] | None:
    """Both lists kept under ``keys``, or ``None`` when either is missing or the cache does not answer (logged)."""
    try:
        found = [cache.get(key) for key in keys]
    except Exception:
        logger.exception("base.activation.cache_unavailable: the apps off are read from the rows.")
        return None
    if not all(isinstance(value, list) for value in found):
        return None
    return found[0], found[1]
