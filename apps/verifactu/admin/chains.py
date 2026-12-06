"""The chain heads, only to be read, and each chain's send control, whose queue is rescheduled through the
operation."""

from django.contrib import admin, messages
from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext_lazy

from apps.verifactu.admin.support import ReadOnlyAdmin, SupportActions
from apps.verifactu.models.chains import Chain, SendControl
from apps.verifactu.models.records import Record

RESCHEDULE_CHAIN = _("Reschedule its queue: send with the next pass")
CHAINS_RESCHEDULED = ngettext_lazy(
    "Rescheduled: %(count)s chain goes out with the next pass.",
    "Rescheduled: %(count)s chains go out with the next pass.",
    "count",
)
NOTHING_WAITING = _("nothing is waiting in its queue.")


@admin.register(Chain)
class ChainAdmin(ReadOnlyAdmin):
    list_display = (
        "issuer_nif",
        "environment",
        "sequence",
        "last_number",
        "anchor_source",
        "validation_valid",
    )
    list_filter = ("environment",)
    search_fields = ("issuer_nif", "last_number")


@admin.register(SendControl)
class SendControlAdmin(SupportActions, ReadOnlyAdmin):
    """The AEAT's waiting time of each chain, never typed; its queue is rescheduled through the operation."""

    list_display = (
        "issuer_nif",
        "environment",
        "next_send_at",
        "wait_seconds",
        "last_sent_at",
    )
    actions = ["reschedule_chain"]

    @admin.action(description=RESCHEDULE_CHAIN)
    def reschedule_chain(self, request, queryset) -> None:
        """``verifactu.contingency.retry`` on the newest record waiting in each chain: it carries the earlier ones."""
        ctx = self._context(request)
        if ctx is None:
            return
        count = 0
        for control in queryset:
            newest = (
                Record.objects.filter(
                    issuer_nif=control.issuer_nif,
                    environment=control.environment,
                    status__in=Record.UNSENT,
                )
                .order_by("-sequence")
                .first()
            )
            if newest is None:
                self.message_user(
                    request, f"{control}: {NOTHING_WAITING}", messages.WARNING
                )
                continue
            out = self._attempt(
                request, ctx, str(control), "verifactu.contingency.retry", newest.id
            )
            count += out is not None
        if count:
            self.message_user(
                request, CHAINS_RESCHEDULED % {"count": count}, messages.SUCCESS
            )
