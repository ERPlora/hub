"""Django admin of Reports, read only: support sees a business's reports with their blocks, and changes nothing; the
notebook writes through its operations."""

from django.contrib import admin

from apps.reports.models import Block, Report


class ReadOnly:
    def has_add_permission(self, request, obj=None) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False


class BlockInline(ReadOnly, admin.StackedInline):
    model = Block
    extra = 0
    fields = ("position", "request", "sources", "code", "chart", "status", "error_code", "calculated_at")


@admin.register(Report)
class ReportAdmin(ReadOnly, admin.ModelAdmin):
    list_display = ("title", "saved_at", "period", "updated_at")
    search_fields = ("title",)
    fields = ("id", "title", "saved_at", "created_by", "sources", "period", "period_from", "period_to", "updated_at")
    inlines = [BlockInline]
