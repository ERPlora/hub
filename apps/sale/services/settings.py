"""The sale app's settings, payment methods, departments and quick notes."""


from django.db import IntegrityError
from django.utils import timezone, translation
from django.utils.translation import gettext_lazy as _
from live.confirm import Confirm
from live.context import OperationContext
from live.errors import Conflict
from live.operations import atomic, operation
from live.outbox import record_event

from apps.sale import events
from apps.sale.models.departments import Department, QuickNote
from apps.sale.models.payment_methods import PaymentMethod
from apps.sale.models.settings import Settings
from apps.sale.queries.business import actor
from apps.sale.queries.departments import (
    department_rates,
    department_row,
    find_department,
    find_quick_note,
    find_tax_category,
    quick_note_row,
)
from apps.sale.queries.payment_methods import allowed_types, payment_method_row
from apps.sale.queries.settings import current_settings, settings_row
from apps.sale.schemas.settings import (
    DepartmentIn,
    DepartmentOut,
    DepartmentRefIn,
    DepartmentUpdateIn,
    PaymentMethodIn,
    PaymentMethodOut,
    QuickNoteIn,
    QuickNoteOut,
    QuickNoteRefIn,
    QuickNoteUpdateIn,
    SettingsOut,
    SettingsPatchIn,
)
from apps.sale.services.settings_attempts import department_before, quick_note_before
from base.attempts import attempt_of, saved_once

METHOD_EXISTS = _("There is already a payment method with that name.")


# ── Settings ─────────────────────────────────────────────────────────────────────────────────────


def locked_settings(ctx: OperationContext) -> Settings:
    """The business's settings row, locked; created with the factory values the first time."""
    settings = Settings.objects.select_for_update().first()
    if settings is not None:
        return settings
    try:
        with atomic():
            return Settings.objects.create(updated_by=actor(ctx))
    except IntegrityError:
        return Settings.objects.select_for_update().get()


@operation(
    "sale.settings.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="sale.manage_settings",
    input=SettingsPatchIn,
    output=SettingsOut,
)
def update_settings(ctx: OperationContext, data: SettingsPatchIn) -> dict:
    """Changes the till settings: only the fields sent, the rest keep their value.

    Which payment types charge, products and services shown, customer required, discounts and their cap (in %, per
    discount), parked checks, prices with VAT, the default document (ticket or invoice) and the receipt's texts."""
    settings = locked_settings(ctx)
    sent = data.model_dump(exclude_unset=True, exclude_none=True)
    changes = {
        field: value
        for field, value in sent.items()
        if getattr(settings, field) != value
    }
    if changes:
        for field, value in changes.items():
            setattr(settings, field, value)
        settings.updated_by = actor(ctx)
        settings.save(update_fields=[*changes, "updated_by", "updated_at"])
        record_event(ctx, events.SETTINGS_UPDATED, {"fields": sorted(changes)})
    return settings_row(settings)


# ── Payment methods ──────────────────────────────────────────────────────────────────────────────


@operation(
    "sale.payment_method.create",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="sale.add_paymentmethod",
    input=PaymentMethodIn,
    output=PaymentMethodOut,
)
def create_payment_method(ctx: OperationContext, data: PaymentMethodIn) -> dict:
    """Adds a payment method to the charge sheet (Bizum, bank transfer, vouchers…) with its type: cash, card,
    transfer or other.

    Without a type it is cash: it counts in the till, and in Spain a charge in cash is limited from 1,000 €."""
    taken = {
        name.casefold() for name in PaymentMethod.objects.values_list("name", flat=True)
    }
    if data.name.casefold() in taken:
        raise Conflict(
            str(METHOD_EXISTS),
            code="sale.payment_method_exists",
            fields={"name": str(METHOD_EXISTS)},
        )
    method = PaymentMethod.objects.create(
        name=data.name,
        type=data.type,
        sort_order=data.sort_order,
        created_by=actor(ctx),
    )
    record_event(
        ctx, events.PAYMENT_METHOD_CREATED, {"id": str(method.id), "type": method.type}
    )
    with translation.override(ctx.language):
        return payment_method_row(method, allowed_types(current_settings()))


# ── Departments ──────────────────────────────────────────────────────────────────────────────────


def _department_out(ctx: OperationContext, department: Department) -> dict:
    with translation.override(ctx.language):
        return department_row(department, department_rates([department]))


@operation(
    "sale.department.create",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="sale.manage_settings",
    input=DepartmentIn,
    output=DepartmentOut,
)
def create_department(ctx: OperationContext, data: DepartmentIn) -> dict:
    """Adds a section to the till's open-price sheet: the name the cashier reads, the tax category it charges at
    (key, name or alias) and its position."""
    if (already := department_before(data)) is not None:
        return _department_out(ctx, already)
    department = Department(
        name=data.name,
        tax_category=find_tax_category(data.tax_category_key),
        sort_order=data.sort_order,
        created_by=actor(ctx),
        **attempt_of(data),
    )
    department, now = saved_once(department, lambda: department_before(data), Department.save)
    if now:
        record_event(ctx, events.DEPARTMENT_CREATED, {"id": str(department.id)})
    return _department_out(ctx, department)


@operation(
    "sale.department.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="sale.manage_settings",
    input=DepartmentUpdateIn,
    output=DepartmentOut,
    confirm=Confirm(check="sale.department.find"),
)
def update_department(ctx: OperationContext, data: DepartmentUpdateIn) -> dict:
    """Changes the name, the tax category or the position of a section of the open-price sheet, named by its id or
    its current name.

    What was already sold keeps the name and the VAT it was charged with."""
    department = find_department(data.id, data.department, lock=True)
    if data.name is not None:
        department.name = data.name
    if data.tax_category_key is not None:
        department.tax_category = find_tax_category(data.tax_category_key)
    if data.sort_order is not None:
        department.sort_order = data.sort_order
    department.save()
    record_event(ctx, events.DEPARTMENT_UPDATED, {"id": str(department.id)})
    return _department_out(ctx, department)


@operation(
    "sale.department.delete",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="sale.manage_settings",
    input=DepartmentRefIn,
    output=DepartmentOut,
    confirm=Confirm(check="sale.department.find"),
)
def delete_department(ctx: OperationContext, data: DepartmentRefIn) -> dict:
    """Retires a section of the open-price sheet, named by its id or its name; the lines already sold keep their name
    and VAT."""
    department = find_department(data.id, data.department, lock=True)
    department.is_deleted = True
    department.deleted_at = timezone.now()
    department.save(update_fields=["is_deleted", "deleted_at", "updated_at"])
    record_event(ctx, events.DEPARTMENT_DELETED, {"id": str(department.id)})
    return _department_out(ctx, department)


# ── Quick notes ──────────────────────────────────────────────────────────────────────────────────


@operation(
    "sale.quick_note.create",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="sale.manage_settings",
    input=QuickNoteIn,
    output=QuickNoteOut,
)
def create_quick_note(ctx: OperationContext, data: QuickNoteIn) -> dict:
    """Adds a quick note to the till (no salt): a chip of the line-note sheet, at a position."""
    if (already := quick_note_before(data)) is not None:
        return quick_note_row(already)
    note = QuickNote(text=data.text, sort_order=data.sort_order, created_by=actor(ctx), **attempt_of(data))
    note, now = saved_once(note, lambda: quick_note_before(data), QuickNote.save)
    if now:
        record_event(ctx, events.QUICK_NOTE_CREATED, {"id": str(note.id)})
    return quick_note_row(note)


@operation(
    "sale.quick_note.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="sale.manage_settings",
    input=QuickNoteUpdateIn,
    output=QuickNoteOut,
    confirm=Confirm(check="sale.quick_note.find"),
)
def update_quick_note(ctx: OperationContext, data: QuickNoteUpdateIn) -> dict:
    """Changes the text or the position of a quick note of the till, named by its id or its current text."""
    note = find_quick_note(data.id, data.quick_note, lock=True)
    if data.text is not None:
        note.text = data.text
    if data.sort_order is not None:
        note.sort_order = data.sort_order
    note.save()
    record_event(ctx, events.QUICK_NOTE_UPDATED, {"id": str(note.id)})
    return quick_note_row(note)


@operation(
    "sale.quick_note.delete",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="sale.manage_settings",
    input=QuickNoteRefIn,
    output=QuickNoteOut,
    confirm=Confirm(check="sale.quick_note.find"),
)
def delete_quick_note(ctx: OperationContext, data: QuickNoteRefIn) -> dict:
    """Retires a quick note of the till, named by its id or its text; the notes already written keep their text."""
    note = find_quick_note(data.id, data.quick_note, lock=True)
    note.is_deleted = True
    note.deleted_at = timezone.now()
    note.save(update_fields=["is_deleted", "deleted_at", "updated_at"])
    record_event(ctx, events.QUICK_NOTE_DELETED, {"id": str(note.id)})
    return quick_note_row(note)
