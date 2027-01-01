"""Django admin of the agent, for the platform's staff to look at: it is changed only through its operations."""

from django.contrib import admin

from apps.agent.models import Assignment, Settings


class ReadOnly(admin.ModelAdmin):
    def has_add_permission(self, request, obj=None) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False


@admin.register(Assignment)
class AssignmentAdmin(ReadOnly):
    list_display = ("app", "assigned", "created_at")


@admin.register(Settings)
class SettingsAdmin(ReadOnly):
    list_display = ("level", "updated_at", "updated_by")
