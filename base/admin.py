"""Django admin of base: only on the platform host (``hubs.erplora.com``, locally ``hubs.localhost:8000``), for the staff.

Every other host answers 404 to ``/admin/`` (``base.middleware``).

The deep link ``/admin/hub/<slug>/``, where «Open in the Hub admin» of the
SaaS admin lands, chooses the hub the admin works on: it is kept in the session and every admin
page shows it in a banner (``templates/admin/base_site.html`` through :func:`admin_hub_context`).
"""

from django.contrib import admin, messages
from django.http import Http404, HttpRequest, HttpResponseRedirect
from django.urls import reverse
from django.utils.functional import SimpleLazyObject
from django.utils.translation import gettext, gettext_lazy, ngettext
from live.context import OperationContext
from live.errors import OperationError

from base import platform_hub
from base.models.activation import AppActivation
from base.models import Hub, Membership
from base.models.custom_fields import CustomField
from base.models.locations import Location
from base.models.scheduler import TaskSchedule
from base.registry import REGISTRY_SCOPE
from base.schemas.demos import DemoSlugIn
from base.services.demos import demo_expire

#: The hub chosen for the admin (its slug), set by the deep link.
ADMIN_HUB_SESSION_KEY = "admin_hub"


class ReadOnlyAdmin(admin.ModelAdmin):
    """A model's admin that only shows its rows: nothing is added, changed or deleted by hand there (what changes them
    is an operation, or nothing)."""

    def has_add_permission(self, request: HttpRequest) -> bool:
        return False

    def has_change_permission(self, request: HttpRequest, obj=None) -> bool:
        return False

    def has_delete_permission(self, request: HttpRequest, obj=None) -> bool:
        return False


@admin.register(Membership)
class MembershipAdmin(admin.ModelAdmin):
    list_display = ("user", "host", "role")
    list_filter = ("role", "host")
    search_fields = ("user__username", "user__email", "host")
    list_select_related = ("user",)


@admin.register(Hub)
class HubAdmin(ReadOnlyAdmin):
    """The registry of hubs, read only: the SaaS writes it (``PUT /internal/hubs/{id}``)
    and the worker purges the demos; nothing here adds, changes or deletes a row by hand. «Expire now» ends the
    chosen demos at once through ``base.demo.expire``, for the platform's admins (superusers) only."""

    list_display = ("slug", "name", "status", "is_demo", "expires_at", "vertical", "created_at")
    list_filter = ("status", "is_demo")
    search_fields = ("slug", "name", "=id")
    ordering = ("slug",)
    actions = ["expire_now"]

    @admin.action(description=gettext_lazy("Expire now"), permissions=["expire"])
    def expire_now(self, request: HttpRequest, queryset) -> None:
        """End each chosen demo now: its host answers 410 at once and the worker purges it on its next pass."""
        ctx = OperationContext(
            scope=REGISTRY_SCOPE,
            actor=request.user,
            permissions=frozenset(),
            language=getattr(request, "LANGUAGE_CODE", "en"),
            request=request,
        )
        ended = 0
        for hub in queryset:
            if not hub.is_demo:
                self.message_user(
                    request,
                    gettext("%(slug)s is no demo: only a demo ends here.") % {"slug": hub.slug},
                    messages.WARNING,
                )
                continue
            try:
                demo_expire(ctx, DemoSlugIn(slug=hub.slug))
            except OperationError as refused:
                self.message_user(request, f"{hub.slug}: {refused.message}", messages.ERROR)
                continue
            ended += 1
        if ended:
            self.message_user(
                request,
                ngettext(
                    "%(count)d demo ended: its address answers 410 now and it is purged within a minute.",
                    "%(count)d demos ended: their addresses answer 410 now and they are purged within a minute.",
                    ended,
                )
                % {"count": ended},
                messages.SUCCESS,
            )

    def has_expire_permission(self, request: HttpRequest) -> bool:
        """Only the platform's admins (``platform_admin``: staff and superuser) end a demo; support only reads."""
        return request.user.is_staff and request.user.is_superuser

    def get_readonly_fields(self, request: HttpRequest, obj=None):
        return [field.name for field in self.model._meta.fields]


@admin.register(TaskSchedule)
class TaskScheduleAdmin(admin.ModelAdmin):
    """The apps' scheduled tasks (``base.scheduler``): the apps declare them and the worker writes them when it
    starts, so none is added here and the declaration is read-only; ``next_run`` can be brought forward (the
    task runs on the worker's next tick once it has come). One that runs on demand takes its time from its app again
    at the end of every visit to the business: a time brought forward stands only until then."""

    list_display = ("app_label", "name", "operation", "cron", "next_run", "last_run")
    list_filter = ("app_label",)
    search_fields = ("app_label", "name", "operation")
    fields = ("app_label", "name", "operation", "cron", "next_run", "last_run")
    readonly_fields = ("app_label", "name", "operation", "cron", "last_run")

    def has_add_permission(self, request: HttpRequest) -> bool:
        return False


@admin.register(Location)
class LocationAdmin(admin.ModelAdmin):
    """The business's locations: no screen of the Hub shows them yet. Which one is the default is
    read only (every hub's database is born with «Main» as its default, ``base/migrations/0015``), the default stays
    active and is never deleted, so a hub always has one; another place is added, renamed, turned off or deleted."""

    list_display = ("name", "is_default", "is_active", "created_at")
    list_filter = ("is_active",)
    search_fields = ("name",)
    ordering = ("-is_default", "name")

    def get_readonly_fields(self, request: HttpRequest, obj=None):
        if obj is not None and obj.is_default:
            return ("is_default", "is_active", "created_at")
        return ("is_default", "created_at")

    def has_delete_permission(self, request: HttpRequest, obj=None) -> bool:
        if obj is not None and obj.is_default:
            return False
        return super().has_delete_permission(request, obj)


@admin.register(AppActivation)
class AppActivationAdmin(ReadOnlyAdmin):
    """Which apps each business turned on or off, and which it chose, as they are: read only. Turning
    one on or off is ``base.app.enable``/``base.app.disable`` (the apps it needs, the plan's limit, the event), never a
    row edited by hand; a business without rows has every app off (``base.activation``)."""

    list_display = ("host", "app", "state", "chosen", "changed_at")
    list_filter = ("state", "chosen")
    search_fields = ("host", "app")


@admin.register(CustomField)
class CustomFieldAdmin(ReadOnlyAdmin):
    """The fields each business added to its records, as they are: read only. Its operations are what changes one, and
    what takes its values off the records with it."""

    list_display = ("name", "entity", "field_type", "is_required", "sort_order", "is_active")
    list_filter = ("entity", "field_type", "is_required", "is_active")
    search_fields = ("name",)


def open_hub(request: HttpRequest, slug: str) -> HttpResponseRedirect:
    """Choose ``slug`` (a business's or a demo's) for this admin session and go to the admin's index; 404 if it is no
    hub's slug.

    Routed behind ``admin.site.admin_view`` (staff only). ``base.middleware`` then opens the chosen hub's database for
    every admin page of the session.
    """
    try:
        # A demo (``demo-<8 hex>``) is a hub of the registry too.
        platform_hub.validate_served_slug(slug, allow_demo=True)
    except ValueError as exc:
        raise Http404(f"{slug!r} is no hub's slug ({exc}).") from None
    request.session[ADMIN_HUB_SESSION_KEY] = slug
    return HttpResponseRedirect(reverse("admin:index"))


def admin_hub_context(request: HttpRequest) -> dict[str, SimpleLazyObject]:
    """Context processor: ``admin_hub_label`` («Hub: a») when the admin session has chosen a hub, empty otherwise. Read
    only by a page that shows it: an error page answered to an unknown host never reads the session."""
    return {"admin_hub_label": SimpleLazyObject(lambda: _admin_hub_label(request))}


def _admin_hub_label(request: HttpRequest) -> str:
    session = getattr(request, "session", None)
    slug = session.get(ADMIN_HUB_SESSION_KEY) if session is not None else None
    return gettext("Hub: %(slug)s") % {"slug": slug} if slug else ""
