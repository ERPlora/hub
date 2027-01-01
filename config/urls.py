"""URLconf of hub-next: Django's own prefixes first, then the SPA for every other path.

``/healthz`` is answered by ``base.health.HealthCheckMiddleware`` before the Host is validated,
so it has no route here; ``/readyz`` (it reads the database) is a route on the real hosts.
"""

from django.contrib import admin
from django.urls import path, re_path
from django.utils.translation import gettext_lazy
from live.csp import csp_report
from live.live_view import live_stream
from live.spa import BASE_NON_SPA_PREFIXES

from base.admin import open_hub
from base.auth_views import auth_badge, auth_callback, auth_login, auth_logout, auth_pin
from base.entry_views import auth_entry
from base.error_report import error_report
from base.health import readyz
from base.image_catalog import catalog_image
from base.internal import demo_codes, demos, hub, hub_dumps, hub_restore, hub_state, sessions_revoke, usage
from base.internal_platform import (
    platform_invoice_create,
    platform_invoice_get,
    platform_invoice_pdf,
    platform_invoices_health,
)
from base.internal_support import support_message
from base.internal_whatsapp import whatsapp_channel, whatsapp_inbound, whatsapp_status
from base.mcp_door import mcp_door
from base.media import media
from base.microsoft_return import microsoft_callback
from base.public_door import call, open_page, root_routes
from base.public_notices import notify
from base.spa import spa, spa_route
from config.api import api
from config.mcp_never import NEVER

# Prefixes of hub-next on top of the shared ones: the print socket, the public pages and the login
# through the SaaS.
NON_SPA_PREFIXES = (*BASE_NON_SPA_PREFIXES, "ws", "p", "auth")

# A cut of the database is no fault of the server (BASE-F111): 503 with Retry-After, which live.database_cut's middleware
# waits for and repeats while it may; anything else, Django's own 500.
handler500 = "base.database_cut.server_error"

# ERPlora's name on every page of the staff's admin, never «Django administration» (as the SaaS's admin does).
admin.site.site_header = "ERPlora Hub"
admin.site.site_title = "ERPlora Hub Admin"
admin.site.index_title = gettext_lazy("Administration")

urlpatterns = [
    # The deep link of the SaaS admin's «Open in the Hub admin»; before the admin's own
    # admin/<app_label>/, which would otherwise take it.
    path("admin/hub/<str:slug>/", admin.site.admin_view(open_hub), name="admin-hub"),
    path("admin/", admin.site.urls),
    # Before the API's prefix, which would otherwise answer them.
    path("api/live", live_stream, name="live-stream"),
    path("api/error-report", error_report, name="error-report"),
    # The business's own AI programs (MCP), each with an API key.
    path("api/mcp", mcp_door(never=NEVER), name="mcp"),
    path("api/", api.urls),
    path("csp-report/", csp_report, name="csp-report"),
    path("readyz", readyz, name="readyz"),
    path("auth/login", auth_login, name="auth-login"),
    path("auth/callback", auth_callback, name="auth-callback"),
    path("auth/logout", auth_logout, name="auth-logout"),
    path("auth/pin", auth_pin, name="auth-pin"),
    path("auth/badge", auth_badge, name="auth-badge"),
    path("auth/entry", auth_entry, name="auth-entry"),
    path("auth/microsoft/callback", microsoft_callback, name="auth-microsoft-callback"),
    path("internal/demos", demos, name="internal-demos"),
    path("internal/demos/<str:slug>/codes", demo_codes, name="internal-demo-codes"),
    path("internal/hubs/<uuid:hub_id>", hub, name="internal-hub"),
    path("internal/hubs/<uuid:hub_id>/restore", hub_restore, name="internal-hub-restore"),
    path("internal/hubs/<uuid:hub_id>/dumps", hub_dumps, name="internal-hub-dumps"),
    path("internal/usage", usage, name="internal-usage"),
    path("internal/hubs/<uuid:hub_id>/state", hub_state, name="internal-hub-state"),
    path("internal/sessions/revoke", sessions_revoke, name="internal-sessions-revoke"),
    path("internal/platform/invoices", platform_invoice_create, name="internal-platform-invoices"),
    path(
        "internal/platform/invoices/health",
        platform_invoices_health,
        name="internal-platform-invoices-health",
    ),
    path(
        "internal/platform/invoices/<uuid:invoice_id>",
        platform_invoice_get,
        name="internal-platform-invoice",
    ),
    path(
        "internal/platform/invoices/<uuid:invoice_id>/pdf",
        platform_invoice_pdf,
        name="internal-platform-invoice-pdf",
    ),
    path("internal/whatsapp/inbound", whatsapp_inbound, name="internal-whatsapp-inbound"),
    path("internal/whatsapp/status", whatsapp_status, name="internal-whatsapp-status"),
    path("internal/whatsapp/channel", whatsapp_channel, name="internal-whatsapp-channel"),
    path("internal/support/message", support_message, name="internal-support-message"),
    # A page with a key of its route's own (a customer's personal link): before the files, so that a business called
    # «media» or «catalog» opens it too; their files' names never fit one slug segment.
    path("p/<str:slug>/<str:name>/<slug:key>", open_page, name="public-page-key"),
    # A third party's signed notice (base.public_notices), before the files for the same reason.
    path("p/<str:slug>/notify/<str:operation>", notify, name="public-notice"),
    # The hub file store's files (base.media), on the hub's own host; /p is the public pages' prefix.
    path("p/media/<str:hub>/<path:name>", media, name="media"),
    # The shared image library (base.image_catalog): every hub's, so on any host and to anyone.
    path("p/catalog/<str:folder>/<str:name>", catalog_image, name="catalog-image"),
    # The pages the apps give the business's customers, without a session (base.public_door), and their calls.
    path("p/<str:slug>/api/<str:operation>", call, name="public-call"),
    path("p/<str:slug>/<str:name>", open_page, name="public-page"),
    # The pages at the root of the business's address (the chat's /chat and /chat/<key>), before the SPA: their key
    # takes only its exact form, so the team's screens under the same first segment stay the SPA's.
    *root_routes(),
    # Last: every other path, save one that names a file (/robots.txt, /favicon.ico), which is a plain 404.
    re_path(spa_route(NON_SPA_PREFIXES), spa, name="spa"),
]
