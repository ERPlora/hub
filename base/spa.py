"""The SPA's HTML for every path without a URL of its own in Django (last route of the URLconf).

Next to ``spa-config`` it embeds the result of ``base.session.me`` (``session-me``), so the shell
paints the menu and decides on the login without a first round trip. ``spa-config`` carries
``loginUrl``, ``/auth/login``, where the shell's auth gate sends (appending ``?next=``): the Hub's own
jump to the SaaS's login, which gives it its ``state``. ``hub-home`` carries this hub's name (the SaaS's, which heads the
Home), where its plan is changed on the SaaS (``/dashboard/store/plans?business=<hub id>``, the menu's «Upgrade
plan»), the SaaS's account page (the user menu's «My account»), the address of its support (the Support screen) and this
business on the SaaS's panel with its «Members» (``manage_url`` and ``members_url``; only with ``base.open_management``,
for who manages it there), those only
to a session opened with the account, and the session's way in (``access``: «Switch user», the idle lock;
``base.queries.access.shell_access``), the person's own appearance (``preferences``) and the apps whose help is ready
(``help_apps``, ``base.help.get``). The addresses on erplora.com
are the usual ones, which ask to sign in: their click goes with the pass ``base.saas_pass.create`` signs, never
embedded here, where it would expire in a minute and any script could read it. ``widget-list`` carries
``base.widget.list`` as its live query answers it to this person: the Home's board mounts its panels with it, so their
data goes in the same live stream as the list instead of reopening it on every load (the live answer then wins). Both
go only to a person with a session: the auth gate sends anyone else to the login, so their HTML names neither the
business nor the hub's id.

``spa`` is the view ``base.middleware`` knows by identity; it dispatches. A visitor without a session who loads
``/`` of a hub with a published website gets that website (``base.public_home``), which never passes through
``render_spa``: no CSRF cookie, no ``never_cache``. Everyone else gets the shell.

A path that names a file (:data:`NOT_A_FILE`: ``/robots.txt``, ``/favicon.ico``, ``/wp-login.php``) is no route of
the SPA (:func:`spa_route`): without a URL of its own it gets Django's plain 404, with no shell and no cookie, with a
session or without and whatever it accepts. A crawler reads no HTML as the hub's ``robots.txt`` (a 404 there means
«no rules»), and a browser's ``/favicon.ico`` leaves no ``csrftoken`` on the website's visitor.
"""

from django.conf import settings
from django.http import HttpRequest, HttpResponse
from django.urls import reverse
from django.views.decorators.http import require_safe
from live.context import get_builder
from live.errors import OperationError
from live.ninja import run_operation_sync
from live.spa import render_spa, spa_path_pattern

from base import assistant_catalog_mode, public_home, queries, saas_store, table_tools
from base.attempt_fields import attempt_fields
from base.access import CREDENTIAL_SESSION_KEY
from base.assistant import server_chat
from base.assistant.tools import NOT_FROM_CHAT
from base.ai import browser_mode
from base.auth import SAAS_PANEL_PATH, saas_url
from base.models.sessions import SessionOwner
from base.operations import HostScopeResolver
from base.permissions import OPEN_MANAGEMENT

SESSION_ME_ID = "session-me"
HUB_HOME_ID = "hub-home"
WIDGET_LIST_ID = "widget-list"
#: The systems erplora.com publishes the ERPlora app for (PUBLIC-F24: no macOS, nothing is signed for it), in the order
#: they are offered: the till's own first.
APP_PLATFORMS = ("windows", "linux", "android")
#: A path whose last segment has an extension names a file, and no route of the SPA looks like one (its parameters
#: are ids). It is the fallback rule of connect-history-api-fallback and of ASP.NET Core's ``{*path:nonfile}``. With a
#: trailing slash too: else ``APPEND_SLASH`` would send ``/robots.txt`` to ``/robots.txt/``, and that to the shell.
NOT_A_FILE = r"(?!.*\.[^/]*/?$)"


def spa_route(prefixes: tuple[str, ...]) -> str:
    """The SPA's ``re_path``: every path ``live.spa.spa_path_pattern(prefixes)`` leaves it, save a file's."""
    return rf"^{NOT_A_FILE}{spa_path_pattern(prefixes)}"


@require_safe
def spa(request: HttpRequest) -> HttpResponse:
    if not request.user.is_authenticated and request.path_info == "/" and public_home.website_enabled(request):
        return public_home.respond(request)
    return shell(request)


def _widgets(request: HttpRequest) -> dict | None:
    """``base.widget.list`` as its live query answers it to this person, or ``None`` when it refuses them (no Home for
    them): then the board waits for the live answer, as it did before."""
    try:
        return run_operation_sync(request, queries.home.widget_list).model_dump(mode="json")
    except OperationError:
        return None


def _may_manage(request: HttpRequest) -> bool:
    """Whether this person may open the business on erplora.com's panel (their permissions, as an operation reads them)."""
    return get_builder().from_request(request).has(OPEN_MANAGEMENT)


def _on_erplora(request: HttpRequest, hub, *, account: bool) -> dict[str, str]:
    """erplora.com's pages of the person and of this business, and the address of its support: only for a session opened
    with the account. The person who entered a shared till with a PIN has no erplora.com account here."""
    if not account:
        return dict.fromkeys(("plan_url", "account_url", "support_email", "members_url", "manage_url"), "")
    business = saas_url(f"{SAAS_PANEL_PATH}/businesses/{hub.id}") if _may_manage(request) else ""
    return {
        "plan_url": saas_store.plans_url(hub.slug, hub.id),
        "account_url": saas_url(f"{SAAS_PANEL_PATH}/account"),
        # Where the Support screen says to write when erplora.com does not answer.
        "support_email": settings.SUPPORT_EMAIL,
        # «Members» of the business, where people are invited.
        "members_url": f"{business}/members" if business else "",
        # The menu's «Manage on erplora.com».
        "manage_url": business,
    }


def shell(request: HttpRequest, *, blocks: dict | None = None) -> HttpResponse:
    """The SPA's HTML (``render_spa``: never cached, with the CSRF cookie the SDK sends back), with ``blocks`` embedded
    beside the session's (the public door's page puts the business's money there)."""
    me = run_operation_sync(request, queries.sessions.session_me)
    extra_json = {**(blocks or {}), SESSION_ME_ID: me.model_dump(mode="json")}
    hub = getattr(request, "hub", None)
    if hub is not None and request.user.is_authenticated:
        way_in = queries.access.shell_access(request, hub.slug)
        # A session opened before the login kept its credential in it: the shell copies what SessionOwner says, so the
        # user menu's «Support» and «Report a problem» (only for the account) and their operations (BASE-F135, BASE-F108)
        # say the same.
        request.session.setdefault(CREDENTIAL_SESSION_KEY, way_in["credential"])
        extra_json[HUB_HOME_ID] = {
            "name": hub.name,
            **_on_erplora(request, hub, account=way_in["credential"] == SessionOwner.Credential.ACCOUNT),
            "access": way_in,
            "preferences": queries.profile.appearance_of(request.user),
            # ERPlora's own business has no plan: the assistant's panel neither offers one nor asks for one there.
            "platform": hub.is_platform,
            # The ERPlora app of each system erplora.com publishes, always its latest build. Public pages, so they go
            # to anyone, whatever the way in.
            "app_downloads": {platform: saas_url(f"/app/download/{platform}/") for platform in APP_PLATFORMS},
            # The apps whose help is ready (base.help.get).
            "help_apps": queries.app_help.ready_apps(),
            # The pieces the apps put on every list's toolbar; the shell mounts those of the apps on.
            "table_tools": table_tools.declared(),
            # Whether this business also has the assistant that works from the browser, and whether the chat runs on the
            # server at all.
            "assistant_browser": browser_mode.is_on(HostScopeResolver().resolve(request)),
            # Whether that one learns the operations from the catalogue of them.
            "assistant_catalog": assistant_catalog_mode.is_on(HostScopeResolver().resolve(request)),
            "assistant_server": server_chat.is_on(),
        }
        if extra_json[HUB_HOME_ID]["assistant_browser"]:
            # The field of each write that is the key of its attempt, which that assistant puts as a screen does.
            extra_json[HUB_HOME_ID]["attempt_keys"] = attempt_fields()
            # What it neither offers nor runs: the person does it on its screen.
            extra_json[HUB_HOME_ID]["not_from_chat"] = sorted(NOT_FROM_CHAT)
        widgets = _widgets(request)
        if widgets is not None:
            extra_json[WIDGET_LIST_ID] = widgets
    return render_spa(
        request,
        extra_json=extra_json,
        extra_config={"loginUrl": reverse("auth-login")},
    )
