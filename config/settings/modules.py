from decouple import config
from django.core.exceptions import ImproperlyConfigured

from config.settings.core import BASE_DIR, DEBUG, VITE_DEV_PORT, VITE_DEV_SERVER
from config.settings.web import SPA_DIST

# The apps' registry in the SaaS. The image's build fixes the release:
# APP_VERSION (the commit's sha) and APP_RELEASED_AT (its time, ISO 8601), which register_apps
# demands in production and which decide that an older release never overwrites a newer one.
APP_VERSION = config("APP_VERSION", default="")
APP_RELEASED_AT = config("APP_RELEASED_AT", default="")
# What collect_operations writes when the image is built: the catalogue of every operation, as JSON.
OPERATIONS_CATALOG_DIR = BASE_DIR / "operations"
# translate_workbooks (development only: the anthropic client is a dev dependency; ANTHROPIC_API_KEY
# in the local .env) writes each module's WORKBOOK.<language>.md with this model.
WORKBOOK_TRANSLATION_MODEL = config(
    "WORKBOOK_TRANSLATION_MODEL", default="claude-haiku-5-5"
)

# reCAPTCHA Enterprise, score-based and invisible, on the sends of the public pages: the chat's message and the online
# booking (base.public_recaptcha). Off by default; switched on, it takes both of erplora.com's keys or the
# process does not start. Google unreachable lets those sends through: the trap field and the limits still hold.
RECAPTCHA_ENABLED = config("RECAPTCHA_ENABLED", default=False, cast=bool)
RECAPTCHA_SITE_KEY = config("RECAPTCHA_SITE_KEY", default="")
RECAPTCHA_API_KEY = config("RECAPTCHA_API_KEY", default="")
RECAPTCHA_PROJECT = config("RECAPTCHA_PROJECT", default="erplora")
if RECAPTCHA_ENABLED:
    for _name, _value in (("RECAPTCHA_SITE_KEY", RECAPTCHA_SITE_KEY), ("RECAPTCHA_API_KEY", RECAPTCHA_API_KEY)):
        if not _value:
            raise ImproperlyConfigured(f"{_name} is required with RECAPTCHA_ENABLED=True.")
try:
    RECAPTCHA_MIN_SCORE = float(config("RECAPTCHA_MIN_SCORE", default="0.5"))
except ValueError:
    RECAPTCHA_MIN_SCORE = -1.0
if not 0 <= RECAPTCHA_MIN_SCORE <= 1:
    raise ImproperlyConfigured("RECAPTCHA_MIN_SCORE must be a number from 0 to 1.")

# Operations, live queries and the SPA (packages/live).

LIVE = {
    "context_builder": "base.operations.HubContextBuilder",
    "control_alias": "default",
    # Every operation's transaction opens on the alias of its use_hub; the registry's, on control. An
    # operation of an app the business has no right to answers 402 before (base.entitlement).
    "operation_database": "base.entitlement.operation_database",
    # Where live.operations.atomic() opens (a services.py's savepoint): the active use_hub's alias, inside an operation
    # its transaction's; without a context HubContextMissing, never control's by omission.
    "current_database": "base.tenancy.context.current_alias",
    # Inside each command's own transaction, once it ran: what a manager may approve, done by whoever may do it
    # themselves, goes on the record of approvals.
    "after_command": "base.approval_note.note",
    # A cut of the database (a restart, AWS's maintenance, the Blue/Green switchover;
    # BASE-F111): a read, and what was not applied, waits and tries again up to this long in the whole request, far below
    # the 120 s of the load balancer. What tries again on its own gets its 503 at once: the SaaS's /internal, and
    # /readyz, which has to say the database is gone before its probes give up.
    "database_cut": {
        "wait_seconds": config("DB_CUT_WAIT_SECONDS", default=20, cast=int),
        "no_wait_prefixes": ("/internal/", "/readyz"),
    },
    # Hub slugs (live.slugs): 3–63 characters in production; local development also opens the
    # one-letter demo hubs a and b (a.localhost:8000, b.localhost:8000).
    "hub_slug_min_length": 1 if DEBUG else 3,
    "spa": {
        "entry": "frontend/main.ts",
        "manifest": SPA_DIST / ".vite" / "manifest.json",
        "dev_server": VITE_DEV_SERVER if DEBUG else None,
        "palette_default": "erplora",
        # THEME_PALETTES of packages/ui/src/shell/theme.ts: the ep_palette cookie may name any of them.
        "palettes": [
            "erplora",
            "terracotta",
            "corporate",
            "minimal",
            "forest",
            "ocean",
            "violet",
        ],
        # The canvas of each palette of packages/ui/src/shell/brandbook.ts, light and dark: the colour of the status bar
        # of the Hub installed on a phone, which the HTML names before the SPA paints.
        "theme_colors": {
            "erplora": {"light": "#f6f7f9", "dark": "#0b0c0e"},
            "terracotta": {"light": "#FAF8F4", "dark": "#0B0A09"},
            "corporate": {"light": "#F6F8FB", "dark": "#0A0E14"},
            "minimal": {"light": "#ffffff", "dark": "#0A0A0A"},
            "forest": {"light": "#FAF6EE", "dark": "#14110D"},
            "ocean": {"light": "#F4F8FC", "dark": "#060B14"},
            "violet": {"light": "#FBF7FA", "dark": "#0D0814"},
        },
        # The old hub's tab and home-screen icons (its apps/web/public/icons/), static files of base: without a
        # <link>, the browser asks for /favicon.ico, which names a file and is a plain 404 (base.spa.NOT_A_FILE).
        # The web manifest is what lets Chrome install the Hub as an app; no service worker, Chrome no longer needs one.
        "icons": [
            {"rel": "icon", "path": "base/icons/favicon.ico", "sizes": "any"},
            {"rel": "apple-touch-icon", "path": "base/icons/apple-touch-icon.png"},
            {"rel": "manifest", "path": "base/manifest.webmanifest"},
        ],
    },
    # The repo is its own pnpm workspace (packages/ui is a submodule), so Vite runs from here, with the
    # port Django read (environment or .env): vite.config.ts reads VITE_DEV_PORT from the process
    # environment only, and a Vite on another port than the page's leaves a page that never loads.
    "vite": {
        "command": ["env", f"VITE_DEV_PORT={VITE_DEV_PORT}", "pnpm", "run", "dev"],
        "cwd": str(BASE_DIR),
    },
    "recaptcha": {
        "enabled": RECAPTCHA_ENABLED,
        "project": RECAPTCHA_PROJECT,
        "site_key": RECAPTCHA_SITE_KEY,
        "api_key": RECAPTCHA_API_KEY,
        "min_score": RECAPTCHA_MIN_SCORE,
        # The action of each send (its operation's name, base.public_recaptcha.action).
        "fail_open_on_unavailable": {"chat_public_send", "online_booking_public_book"},
    },
}

# The apps whose assistant tools all say what a person types to ask for them (AI.asks, live.E020), but the ones a screen
# opens by default, which may say none: an app joins in the pull request that completes its asks, and layer 1 of the
# assistant's QA (base/tests/test_assistant_asks.py) checks each ask reaches its tool, role by role, and that every app
# whose tools say asks is here. The list is written only here, one app per line (hub#1144).
LIVE_ASSISTANT_ASKS_REQUIRED = (
    "agent",
    "appointment",
    "attendance",
    "base",
    "cash_register",
    "chat",
    "combo",
    "customer",
    "demo",
    "email_inbox",
    "expense",
    "flow",
    "inventory",
    "invoice",
    "kitchen",
    "modifier",
    "online_booking",
    "online_order",
    "pricing",
    "printing",
    "redsys",
    "reports",
    "reservation",
    "sale",
    "sales_order",
    "schedule",
    "service",
    "staff",
    "table",
    "task",
    "tax",
    "tip",
    "verifactu",
    "website",
    "whatsapp_inbox",
)
