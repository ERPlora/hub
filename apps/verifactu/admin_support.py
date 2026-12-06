"""What every page of the admin shares: shown whole and never typed, and the staff's actions run as the module's
operations on the hub chosen in the admin session, each refusal told with the invoice it was about."""

from django.contrib import admin, messages
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext, Scope
from live.errors import OperationError
from live.operations import get

from base.admin import ADMIN_HUB_SESSION_KEY

#: What the staff may run here: send and ask the AEAT, correct a rejection.
STAFF_PERMISSIONS = frozenset({"verifactu.transmit_record", "verifactu.correct_record"})

CHOOSE_A_HUB = _(
    "Choose a hub first (its link in the SaaS admin): the action runs on that hub."
)


def _staff_context(request) -> OperationContext | None:
    """The staff member on the hub chosen in the admin session; ``None`` without one."""
    slug = request.session.get(ADMIN_HUB_SESSION_KEY)
    if not slug:
        return None
    return OperationContext(
        scope=Scope("host", slug),
        actor=request.user,
        permissions=STAFF_PERMISSIONS,
        language=getattr(request, "LANGUAGE_CODE", "en"),
        request=request,
    )


def _run(ctx: OperationContext, name: str, data: dict):
    """The operation ``name`` with ``data`` validated as its route would."""
    operation = get(name)
    return operation(ctx, operation.input.model_validate(data))


def said_with_counts(sentence, counts: dict, tally: dict[str, int]) -> str:
    """``sentence`` with each number of ``tally`` said by its own words in ``counts``, each in the singular or the
    plural its number asks for."""
    return str(sentence) % {key: counts[key] % {"count": number} for key, number in tally.items()}


class ReadOnlyAdmin(admin.ModelAdmin):
    """Every field shown, none typed; nothing added, changed or deleted."""

    def get_readonly_fields(self, request, obj=None) -> tuple:
        return tuple(field.name for field in self.model._meta.concrete_fields)

    def has_add_permission(self, request, obj=None) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False


class SupportActions:
    """The actions' plumbing: the staff's context or a message saying a hub is missing, and each refusal of an
    operation told with the invoice it was about."""

    def _context(self, request) -> OperationContext | None:
        ctx = _staff_context(request)
        if ctx is None:
            self.message_user(request, str(CHOOSE_A_HUB), messages.ERROR)
        return ctx

    def _attempt(self, request, ctx, label: str, name: str, record_id) -> object | None:
        try:
            return _run(ctx, name, {"record_id": str(record_id)})
        except OperationError as refusal:
            self.message_user(request, f"{label}: {refusal.message}", messages.WARNING)
            return None
