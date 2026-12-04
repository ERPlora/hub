"""Django admin of Chat, read only: which account the chat uses, and which inbox conversation each chat conversation
is. What a conversation says is the Email inbox's; a conversation's key is never shown."""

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
    list_display = ("account", "website_button", "updated_at", "updated_by")
    fields = ("id", "account", "website_button", "updated_at", "updated_by")


@admin.register(Conversation)
class ConversationAdmin(ReadOnlyAdmin):
    list_display = ("id", "inbox_conversation", "language", "started_at")
    fields = ("id", "inbox_conversation", "language", "started_at")
