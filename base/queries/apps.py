"""The business's apps (``base.app.list``, ``base.app.get``), the app a person names, and the state of their
activations."""

import datetime as dt
import re
import unicodedata
from collections.abc import Iterable, Mapping
from typing import Any

from django.conf import settings
from django.db.models import Q, Min
from django.utils import timezone, translation
from django.utils.translation import gettext, gettext_lazy
from live.context import OperationContext
from live.errors import Conflict, NotFound
from live.meta import Category, module_configs
from live.operations import operation

from base import activation, app_switch, business, entitlement, home, listing, saas_store
from base.models.activation import AppActivation
from base.models import Hub
from base.permissions import ADMINISTER_HUB, VIEW_HOME
from base.schemas.apps import AppListIn, AppListOut, AppNameOut, AppRefIn, AppRefOut


# ── Apps ───────────────────────────────────────────────────────────────────────────────────────────────────────


class AppVetoed(Conflict):
    """An app refused to go off or on (its ``can_disable``, ``can_enable``): 409, with its reason as the message and
    its id."""

    def __init__(self, message: str, *, app: str) -> None:
        super().__init__(message, code="base.app_vetoed")
        self.app = app

    def envelope(self) -> dict:
        envelope = super().envelope()
        envelope["error"]["app"] = self.app
        return envelope


class AppRequired(Conflict):
    """Turning off an app another app on needs: 409, with those apps (they go off first)."""

    def __init__(self, message: str, *, required_by: list[str]) -> None:
        super().__init__(message, code="base.app_required")
        self.required_by = list(required_by)

    def envelope(self) -> dict:
        envelope = super().envelope()
        envelope["error"]["required_by"] = list(self.required_by)
        return envelope


def app_off_refusal(  # noqa: PLR0913, PLR0917
    ctx: OperationContext,
    label: str,
    current: Mapping[str, activation.Activation],
    graph: activation.Graph,
    said: Mapping[str, str],
    kept: Iterable[str] = (),
) -> tuple[str, str] | None:
    """Why ``label`` can't go off because an app refuses, as ``(who refuses, what the person reads)``, from ``said``
    (``base.activation.refusals``); ``None`` when none of those it depends on does. Its own reason first: it holds
    whatever the others do (hub#997). One an app on needs says that app's reason, never «turn it off first», which
    nobody can do while it refuses (hub#619). ``kept`` never goes off along with it (``activation.mandatory_on``)."""
    keeping = activation.keeping_on(label, current, graph, kept)
    who = label if label in said else next((other for other in keeping if other in said), None)
    if who is None:
        return None
    if who not in activation.required_by(label, current, graph):
        return who, said[who]
    names = {config.label: config.verbose_name for config in module_configs()}
    with translation.override(ctx.language):
        return who, gettext("%(app)s can't be turned off: %(needed_by)s needs it. %(reason)s") % {
            "app": names[label],
            "needed_by": names[who],
            "reason": said[who],
        }


def refuse_off(
    ctx: OperationContext, label: str, current: Mapping[str, activation.Activation], graph: activation.Graph, country: str
) -> None:
    """409 when ``label`` can't go off: ``base.app_vetoed`` when an app refuses, with the reason the Apps screen shows
    under it (``app_off_refusal``), or ``base.app_required`` while an app on needs it, naming the ones to turn off. What
    ``base.app.disable`` answers, and its card's check before anyone is asked."""
    kept = activation.mandatory_on(current, country)
    said = activation.refusals(activation.keeping_on(label, current, graph, kept), ctx=ctx, kept=kept, country=country)
    refused = app_off_refusal(ctx, label, current, graph, said, kept)
    if refused is not None:
        raise AppVetoed(refused[1], app=refused[0])
    needed = activation.required_by(label, current, graph)
    if needed:
        # The ones to turn off: those chosen (what came along goes off with them).
        first = [other for other in needed if current[other].chosen] or needed
        raise AppRequired(_turn_off_first(first, ctx.language), required_by=needed)


def _turn_off_first(labels: list[str], language: str) -> str:
    """«Turn off A and B first.», as the screens order and join names."""
    with translation.override(language):
        names = {config.label: str(config.verbose_name) for config in module_configs()}
        said = listing.joined(listing.ordered(names.get(label, label) for label in labels), language)
        return gettext("Turn off %(apps)s first.") % {"apps": said}


# Not an assistant tool: the Apps screen's own read; the assistant knows the apps by its catalogue.
@operation("base.app.list", kind="query", permission=VIEW_HOME, input=AppListIn, output=AppListOut, not_for_models="system")
def app_list(ctx: OperationContext, data: AppListIn) -> dict:
    """Every app of the business, on or not, as the apps page shows it. Each with its state, where its right comes from,
    what it needs and what needs it, and why flipping its switch would be refused.

    Also the plan's limit of chosen apps against the chosen ones on, and the addresses of erplora.com's store and plans
    for this business. For one app by the name a person says, base.app.get."""
    # Read again whenever an app's state changes (its live notice). It reads the rows and leaves the cache alone:
    # every change of the apps forgets it at its COMMIT, in the cache every process shares.
    hub = Hub.objects.filter(slug=ctx.scope.key).first()
    demo = bool(hub and hub.is_demo)
    configs = home.shown_modules.shown_modules(demo_hub=demo)
    shown = {config.label for config in configs}
    blocked = entitlement.blocked_apps(ctx.scope)
    rights = entitlement.entitlements(None if hub is None or hub.is_demo else hub.state, now=timezone.now())
    graph = activation.module_graph()
    current = activation.states_of(ctx.scope)
    needs = {config.label: entitlement.requires_of(config.label) for config in configs}
    # What the business's country requires on (hub#997): «Mandatory in …», and never off.
    country = hub.country if hub else ""
    kept = activation.mandatory_on(current, country)

    def state(label: str) -> str:
        if label in blocked:
            return "blocked"
        return current[label].state if current[label].wanted else "off"

    # Each hook once for the whole list: a row asking its own would read the business's country once per row.
    wont_go_off = activation.refusals(
        [label for label, row in current.items() if row.wanted], ctx=ctx, kept=kept, country=country
    )
    wont_go_on = activation.refusals(
        [label for label, row in current.items() if not row.on], ctx=ctx, hook=activation.CAN_ENABLE
    )

    def refusal(label: str) -> str | None:
        if label in blocked:
            return None
        if current[label].wanted:
            refused = app_off_refusal(ctx, label, current, graph, wont_go_off, kept)
            return refused[1] if refused else None
        coming = activation.enabling(label, current, graph)
        return next((wont_go_on[other] for other in coming if other in wont_go_on), None)

    with translation.override(ctx.language):
        return {
            "apps": [
                {
                    "id": config.label,
                    "name": str(config.verbose_name),
                    "icon": home.shown_modules.shell_icon(config),
                    "category": config.category,
                    "category_label": str(Category(config.category).label),
                    "summary": str(config.summary),
                    "premium": bool(config.premium),
                    "right": entitlement.FREE if demo else rights[config.label],
                    "state": state(config.label),
                    "chosen": current[config.label].wanted and current[config.label].chosen,
                    "path": _first_screen(ctx, config) if state(config.label) == "on" else None,
                    "requires": sorted(needs[config.label]),
                    "required_by": [
                        label for label in activation.required_by(config.label, current, graph) if label in shown
                    ],
                    "refusal": refusal(config.label),
                    "along_said": app_switch.switch_said(
                        config.label, current, graph, kept, language=ctx.language
                    ),
                    "mandatory": home.mandatory_apps.mandatory_in(config, country),
                }
                for config in configs
            ],
            "country_name": business.country_name(business.country_or_market(country), ctx.language),
            "store_url": saas_store.apps_url(hub.slug, hub.id) if hub is not None else "",
            "plan_url": saas_store.plans_url(hub.slug, hub.id) if hub is not None and not demo else "",
            "max_apps": app_limit(hub),
            "enabled": activation.chosen_on(current, among=shown),
        }


#: What a name that is no app of the business answers (BASE-F24); one that fits several, ``APP_AMBIGUOUS``.
APP_NOT_FOUND = gettext_lazy("No app has that name or id.")
APP_AMBIGUOUS = gettext_lazy("“%(said)s” matches several apps: %(names)s. Say which one.")


def _plain(text: str) -> str:
    """``text`` as a name is compared: case and accents aside, its spaces collapsed."""
    decomposed = unicodedata.normalize("NFKD", text.casefold())
    return " ".join("".join(char for char in decomposed if not unicodedata.combining(char)).split())


def find_app(said: str, *, demo: bool, language: str) -> Any:
    """The app of the business ``said`` names, as a person says it (BASE-F23, F24; hub#539): its id; else the one whose
    name in a language of the Hub is ``said``, case and accents aside («reservas» is Reservas, never Reservas online
    beside it); else the only one with a word of its name that starts so («booking»). 404 when none (the platform is no
    app); 409 ``base.app_ambiguous`` naming them, in ``language``, when several (``reserva``): the person says which,
    as the apps' ``find_*`` of a table or a zone do."""
    configs = home.shown_modules.shown_modules(demo_hub=demo)
    plain = _plain(said)
    found = [config for config in configs if config.label == said.strip()]
    if not found and plain:
        named = {}
        for code, _ in settings.LANGUAGES:
            with translation.override(code):
                for config in configs:
                    named.setdefault(config.label, set()).add(_plain(str(config.verbose_name)))
        starts = re.compile(rf"(?:^|\W){re.escape(plain)}")
        found = [config for config in configs if plain in named[config.label]] or [
            config for config in configs if any(starts.search(name) for name in named[config.label])
        ]
    if not found:
        with translation.override(language):
            raise NotFound(str(APP_NOT_FOUND))
    if len(found) > 1:
        with translation.override(language):
            names = ", ".join(listing.ordered(str(config.verbose_name) for config in found))
            raise Conflict(str(APP_AMBIGUOUS) % {"said": said.strip(), "names": names}, code="base.app_ambiguous")
    return found[0]


@operation(
    "base.app.get",
    kind="query",
    permission=VIEW_HOME,
    input=AppRefIn,
    output=AppRefOut,
)
def app_get(ctx: OperationContext, data: AppRefIn) -> dict:
    """Which of the business's apps a name names, as a person says it, or an id. Its id, its name, what it is for, its
    state and whether the business's country requires it (mandatory: once on, it cannot be turned off).

    A name that fits several apps is refused naming them."""
    hub = Hub.objects.filter(slug=ctx.scope.key).first()
    config = find_app(data.app, demo=bool(hub and hub.is_demo), language=ctx.language)
    row = activation.states_of(ctx.scope)[config.label]
    state = "blocked" if config.label in entitlement.blocked_apps(ctx.scope) else row.state if row.wanted else "off"
    with translation.override(ctx.language):
        return {
            "id": config.label,
            "name": str(config.verbose_name),
            "summary": str(config.summary),
            "state": state,
            "mandatory": home.mandatory_apps.mandatory_in(config, hub.country if hub else ""),
        }


# Not an assistant tool: what the assistant reads before the card of turning an app off (``check``).
@operation(
    "base.app.check_disable",
    kind="query",
    permission=ADMINISTER_HUB,
    input=AppRefIn,
    output=AppNameOut,
)
def check_disable(ctx: OperationContext, data: AppRefIn) -> dict:
    """The app ``base.app.disable`` would turn off, refused as it refuses one that won't go off
    (``refuse_off``), so no card asks the person a yes the hub would not honour. One already off goes through: no app
    refuses while off, and turning it off changes nothing."""
    hub = Hub.objects.filter(slug=ctx.scope.key).first()
    config = find_app(data.app, demo=bool(hub and hub.is_demo), language=ctx.language)
    country = hub.country if hub else ""
    refuse_off(ctx, config.label, activation.states_of(ctx.scope), activation.module_graph(), country)
    with translation.override(ctx.language):
        return {"id": config.label, "name": str(config.verbose_name)}


def app_limit(hub: Hub | None) -> int | None:
    """The plan's limit of apps the business chooses (``plan.max_apps`` of its last photo) among those Apps lists;
    ``None``: no limit (none on a demo, which has no plan, nor on a host without its row, nor a cap those apps never
    reach, as erplora.com says it)."""
    if hub is None or hub.is_demo:
        return None
    return activation.plan_limit(hub.state, len(home.shown_modules.shown_modules()))


def app_activations(host: str) -> dict[str, activation.Activation]:
    """The rows of ``host``'s business (``base.activation.states_of`` reads them): empty while it never changed
    anything."""
    return {
        app: activation.Activation(state, chosen)
        for app, state, chosen in AppActivation.objects.filter(host=host).values_list("app", "state", "chosen")
    }


def activations_due(host: str, now: dt.datetime) -> dict[str, str]:
    """The apps of ``host``'s business whose tables the worker makes now, with the last migration the code that
    asked named (``target``): ``creating`` unless put off (a schema held, a newer code's request), or ``failed`` once
    its next try came."""
    due = Q(state=activation.CREATING) & (Q(next_attempt_at__isnull=True) | Q(next_attempt_at__lte=now)) | Q(
        state=activation.FAILED, next_attempt_at__lte=now
    )
    return dict(
        AppActivation.objects.filter(host=host, app__in=list(activation.module_graph()))
        .filter(due)
        .order_by("app")
        .values_list("app", "target")
    )


def activation_next_at(host: str) -> dt.datetime | None:
    """When the worker has to look into ``host``'s business next for apps to set up: now for one ``creating`` and not put
    off, else the earliest next try of one ``creating`` or ``failed``; ``None`` when none waits."""
    waiting = AppActivation.objects.filter(
        host=host, app__in=list(activation.module_graph()), state__in=[activation.CREATING, activation.FAILED]
    )
    if waiting.filter(state=activation.CREATING, next_attempt_at__isnull=True).exists():
        return timezone.now()
    return waiting.aggregate(next=Min("next_attempt_at"))["next"]


def activations_turning_on(host: str) -> tuple[int, tuple[dt.datetime, ...]]:
    """How many apps of ``host``'s business failed turning on, and since when each one still ``creating`` was asked for
    (``changed_at``: a schema held or a newer code's request puts it off without moving it). Only the apps this code
    knows."""
    rows = AppActivation.objects.filter(
        host=host, app__in=list(activation.module_graph()), state__in=[activation.CREATING, activation.FAILED]
    ).values_list("state", "changed_at")
    failed = sum(1 for state, _since in rows if state == activation.FAILED)
    return failed, tuple(since for state, since in rows if state == activation.CREATING)


def _first_screen(ctx: OperationContext, config: Any) -> str | None:
    """The first entry of the module's menu the person may open; none if it may open none."""
    return next((nav.path for nav in open_entries(ctx, config)), None)


def open_entries(ctx: OperationContext, config: Any) -> list[Any]:
    """The entries of the module's menu the person may open: those whose permission it holds. One that names none
    opens to nobody (``ctx.has(None)`` is true; ``live.E025`` refuses such an entry at startup)."""
    return [nav for nav in config.navigation if nav.permission and ctx.has(nav.permission)]


def _can_see(ctx: OperationContext, config: Any) -> bool:
    """Whether the person sees the module in its menu and «My apps»: it may open one of its entries."""
    return bool(open_entries(ctx, config))


def _may_use(ctx: OperationContext, config: Any) -> bool:
    """Whether the person holds any permission of the module, which other screens use without opening it."""
    return ctx.has(f"{config.label}.view") or any(ctx.has(permission) for permission in config.permissions)
