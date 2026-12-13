"""Django admin of the email inbox's accounts, for the platform's staff: read only, and never the password, a Microsoft
account's grant nor their sealed forms. An account is connected, corrected and disconnected from the business's Settings, where its events are
recorded."""

from django.contrib import admin

from apps.email_inbox.models import Account, AccountAccess, Folder


class _ReadOnly:
    def has_add_permission(self, request, obj=None) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False


class AccountAccessInline(_ReadOnly, admin.TabularInline):
    model = AccountAccess
    extra = 0
    fields = ("person", "granted_at")
    readonly_fields = fields


class FolderInline(_ReadOnly, admin.TabularInline):
    model = Folder
    extra = 0
    fields = ("role", "name", "uidvalidity", "last_uid")
    readonly_fields = fields


@admin.register(Account)
class AccountAdmin(_ReadOnly, admin.ModelAdmin):
    list_display = ("address", "transport", "status", "is_chat", "connected_at", "synced_at")
    list_filter = ("transport", "status", "is_chat")
    search_fields = ("address",)
    fields = (
        "address",
        "transport",
        "signed_in_as",
        "status",
        "status_message",
        "is_gmail",
        "is_chat",
        "imap_host",
        "imap_port",
        "imap_security",
        "imap_username",
        "smtp_host",
        "smtp_port",
        "smtp_security",
        "smtp_username",
        "connected_by",
        "connected_at",
        "sync_due_at",
        "synced_at",
        "failed_at",
        "unreachable_since",
    )
    readonly_fields = fields
    inlines = (AccountAccessInline, FolderInline)
