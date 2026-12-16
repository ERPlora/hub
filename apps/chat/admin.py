"""Django admin of Chat, read only: its settings and its conversations, without what the customer wrote; a conversation's
key is never shown."""

from django.contrib import admin

from apps.chat.models import Conversation, Settings


class ReadOnlyAdmin(admin.ModelAdmin):
    def has_add_permission(self, request, obj=None) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False


@admin.register(Settings)
class SettingsAdmin(ReadOnlyAdmin):
    list_display = ("is_open", "website_button", "updated_at", "updated_by")
    fields = ("id", "is_open", "website_button", "updated_at", "updated_by")


@admin.register(Conversation)
class ConversationAdmin(ReadOnlyAdmin):
    list_display = ("id", "status", "language", "started_at", "last_message_at")
    fields = ("id", "status", "language", "started_at", "last_message_at")
