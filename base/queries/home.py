"""The Home's live queries (``base.setup.status``, ``base.widget.list``, ``base.bell.counters``), the device's notices
and System's cards; their rules are ``base.home``'s."""

from django.utils import timezone, translation
from django.utils.translation import gettext_lazy
from live.context import OperationContext
from live.operations import AI, INTERNAL, operation

from base import activation, bell, home, unpaid_plan
from base.apps_on import active_apps
from base.models.relay import EventDelivery
from base.models import Hub, Membership
from base.permissions import ADMINISTER_HUB, MANAGE_ROLES, VIEW_HOME
from base.schemas.home import (
    NoticeListIn,
    NoticeListOut,
    SetupStatusIn,
    SetupStatusOut,
    SystemCardsIn,
    SystemCardsOut,
    WidgetListIn,
    WidgetListOut,
)
from base.schemas.bell import BellCountersIn, BellCountersOut

from .roles import roles_to_review
from .support_chat import support_counters, support_notices
from .usage import _plan_motives


# --- The Home ---------------------------------------------------------------------------------------------------


@operation(
    "base.setup.status",
    kind="query",
    permission=VIEW_HOME,
    input=SetupStatusIn,
    output=SetupStatusOut,
    ai=AI(
        description=(
            "Reads the Home's checklist for finishing the setup of this business, as this person may see it: its "
            "title as the Home shows it to them (`title`), the only name to give the list; each step with its state "
            "(done, pending, or not available — ours, never something to ask the person to do), its level (needed to "
            "invoice, important, recommended), whether the person can set it up (otherwise an administrator must) and "
            "the screen that completes it; with how many are pending. A step's title and description are its line on "
            "the list, what the step asks for, never what the business has now: done only says it is met (a step "
            "asking for at least one of something is done because there are some, not because there is one), so never "
            "give a count, a name or a setting from those texts; read it with a tool of the step's app."
        ),
        asks={
            "en": ("what's left to set up?", "am I ready to invoice yet?", "what's still pending on the checklist?"),
            "es": (
                "¿qué me falta por configurar?",
                "¿ya puedo facturar?",
                "¿qué queda pendiente para terminar de montar el negocio?",
            ),
        },
    ),
)
def setup_status(ctx: OperationContext, data: SetupStatusIn) -> dict:
    """The Home's checklist for setting up the business: each step of the platform and of the apps on, and whether it is
    done. Also how many are still pending or block invoicing.

    Each step names the screen that completes it. A step that is not the person's task comes as unavailable."""
    with translation.override(ctx.language):
        hub = Hub.objects.filter(slug=ctx.scope.key).first()
        on = active_apps(ctx.scope)
        demo_hub = bool(hub and hub.is_demo)
        country = hub.country if hub else ""
        modules = home.shown_modules.home_modules(on, demo_hub=demo_hub)
        items = _platform_steps(ctx, on, country, demo_hub) + home.setup_steps.module_steps(ctx, modules, country)
        return home.setup_steps.document(items)


def _platform_steps(ctx: OperationContext, on: frozenset[str], country: str, demo_hub: bool) -> list[dict]:
    """«Your apps» (some business app on, but those its country's businesses are born with: with them alone there is
    nothing to sell or invoice, hub#997), «Turn on <app>» for each app mandatory in the business's ``country`` that is off (hub#997)
    and «Your team» (more than one active person), for who runs the hub: who turns apps on and off."""
    if not ctx.has(ADMINISTER_HUB):
        return []
    business_apps = home.shown_modules.business_apps()
    born = activation.born_apps(country)
    if any(label in on and label not in born for label in business_apps):
        apps_state = home.setup_steps.STATE_DONE
    else:
        apps_state = home.setup_steps.STATE_PENDING if business_apps else home.setup_steps.STATE_UNAVAILABLE
    people = Membership.objects.team(ctx.scope.key).count()
    return [
        home.setup_steps.item(
            "base.apps",
            "base",
            state=apps_state,
            required=True,
            level=home.setup_steps.level_of("base.apps", True),
            actionable=True,
            title=gettext_lazy("Your apps"),
            description=gettext_lazy("Turn on at least one business app to start selling or invoicing."),
            icon="ion:grid-outline",
            route=home.mandatory_apps.CATALOGUE_ROUTE,
            order=10,
        ),
        *home.mandatory_apps.mandatory_steps(home.shown_modules.shown_modules(demo_hub=demo_hub), on, country),
        home.setup_steps.item(
            "base.team",
            "base",
            state=home.setup_steps.STATE_DONE if people > 1 else home.setup_steps.STATE_PENDING,
            required=False,
            level=home.setup_steps.level_of("base.team", False),
            actionable=True,
            title=gettext_lazy("Your team"),
            description=gettext_lazy("Add the people who work with you, each with their own way in."),
            icon="ion:people-outline",
            route="/employees",
            order=80,
        ),
    ]


# Not an assistant tool: the Home's panels, the screen's own layout.
@operation(
    "base.widget.list",
    kind="query",
    permission=VIEW_HOME,
    input=WidgetListIn,
    output=WidgetListOut,
    ai=INTERNAL,
)
def widget_list(ctx: OperationContext, data: WidgetListIn) -> dict:
    """The panels this person may put on the Home's board, of the apps on and the business's kind of shop, with the
    query that feeds each one."""
    with translation.override(ctx.language):
        hub = Hub.objects.filter(slug=ctx.scope.key).first()
        configs = home.shown_modules.home_modules(active_apps(ctx.scope), demo_hub=bool(hub and hub.is_demo))
        return {"widgets": home.widgets.widgets(ctx, configs, hub.vertical if hub else "")}


# Not an assistant tool: the cards of System, the screen's own layout (each card reads what it says by its app's queries).
@operation(
    "base.system.cards",
    kind="query",
    permission=VIEW_HOME,
    input=SystemCardsIn,
    output=SystemCardsOut,
    ai=INTERNAL,
)
def system_cards(ctx: OperationContext, data: SystemCardsIn) -> dict:
    """The cards the apps on add to the usage and plan page of System that this person may see, each with the component
    that paints it."""
    hub = Hub.objects.filter(slug=ctx.scope.key).first()
    configs = home.shown_modules.home_modules(active_apps(ctx.scope), demo_hub=bool(hub and hub.is_demo))
    return {"cards": home.system_cards.system_cards(ctx, configs)}


# Not an assistant tool: the bell's counters, the screen's own chrome.
@operation(
    "base.bell.counters",
    kind="query",
    permission=VIEW_HOME,
    input=BellCountersIn,
    output=BellCountersOut,
    ai=INTERNAL,
)
def bell_counters(ctx: OperationContext, data: BellCountersIn) -> dict:
    """The Home's bell: the counters above zero this person may see, gravest first, each with what it means and the
    screen that deals with it.

    The apps' own counters, support's answers to the person, for who manages roles those to review, and for who runs the
    business the events that could not be delivered, the reasons to upgrade its plan and an unpaid invoice of the plan.
    """
    with translation.override(ctx.language):
        hub = Hub.objects.filter(slug=ctx.scope.key).first()
        modules = home.shown_modules.home_modules(active_apps(ctx.scope), demo_hub=bool(hub and hub.is_demo))
        counters = support_counters(ctx) + home.bell_counters.bell_counters(ctx, modules)
        refresh = home.bell_counters.bell_refresh_every(ctx, modules)
        if ctx.has(MANAGE_ROLES) and (count := roles_to_review(ctx.scope)):
            counters.insert(0, bell.notice("base.roles_to_review", bell.ROLES_TO_REVIEW, {"count": count}))
        if ctx.has(ADMINISTER_HUB):
            now = timezone.now()
            unpaid = unpaid_plan.notice(hub, now)
            refresh = min(filter(None, [refresh, unpaid_plan.refresh_every(unpaid, now)]), default=None)
            failed = EventDelivery.objects.filter(
                status=EventDelivery.Status.DEAD, event__scope_kind=ctx.scope.kind
            ).count()
            motives = _plan_motives(hub)
            if motives:
                counters.insert(0, bell.notice("base.plan_limits", bell.PLAN_LIMITS, {"count": motives}))
            if failed:
                counters.insert(0, bell.notice("base.failed_events", bell.FAILED_EVENTS, {"count": failed}))
            if unpaid:
                counters.insert(0, unpaid)
        return {"counters": counters, "refresh_every": refresh}


# Not an assistant tool: the device's notices, which the device itself shows.
@operation(
    "base.notice.list",
    kind="query",
    permission=VIEW_HOME,
    input=NoticeListIn,
    output=NoticeListOut,
    ai=INTERNAL,
)
def notice_list(ctx: OperationContext, data: NoticeListIn) -> dict:
    """The notices of the person's device: what the apps on tell, with their texts filled in, and support's answers to
    the person, newest first."""
    with translation.override(ctx.language):
        hub = Hub.objects.filter(slug=ctx.scope.key).first()
        modules = home.shown_modules.home_modules(active_apps(ctx.scope), demo_hub=bool(hub and hub.is_demo))
        answers, hears = support_notices(ctx)
        notices = home.device_notices.device_notices(ctx, modules) + answers
        return {
            "notices": sorted(notices, key=home.device_notices.instant, reverse=True),
            "sources": home.device_notices.notice_sources(ctx, modules) + hears,
        }
