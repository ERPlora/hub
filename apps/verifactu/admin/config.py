"""The configuration and the own certificate: seen whole and never typed; never the certificate's sealed
material."""

from django.contrib import admin

from apps.verifactu.admin.support import ReadOnlyAdmin
from apps.verifactu.models.config import Config, OwnCertificate


@admin.register(Config)
class ConfigAdmin(ReadOnlyAdmin):
    """Seen whole and never typed: the route is fixed on going live; ``live_paid`` is retired, its column only waits
    to be dropped."""

    exclude = ("live_paid",)
    list_display = (
        "environment",
        "route",
        "representation_status",
        "hub_status",
        "synced_at",
    )

    def get_readonly_fields(self, request, obj=None) -> tuple:
        return tuple(name for name in super().get_readonly_fields(request, obj) if name not in self.exclude)


@admin.register(OwnCertificate)
class OwnCertificateAdmin(admin.ModelAdmin):
    """Whose it is and until when; the sealed material is never a field here."""

    list_display = ("holder", "holder_tax_id", "kind", "expires_at", "uploaded_at")
    fields = (
        "holder",
        "holder_tax_id",
        "kind",
        "expires_at",
        "uploaded_at",
        "uploaded_by",
    )
    readonly_fields = fields

    def has_add_permission(self, request, obj=None) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False
