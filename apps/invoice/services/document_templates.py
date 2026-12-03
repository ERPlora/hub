"""Saving and deleting the business's document templates (INVOICE-F39). Whoever keeps the numbering keeps them, and at
most one is the one new quotes and invoices start from: making one so takes it from the one that was."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation
from live.outbox import record_event

from apps.invoice import events
from apps.invoice.models_template import DocumentTemplate
from apps.invoice.queries.document_templates import find_template, template_detail
from apps.invoice.schemas.blocks import stored_blocks
from apps.invoice.schemas.document_templates import TemplateDeletedOut, TemplateOut, TemplateRefIn, TemplateSaveIn
from apps.invoice.services.writes import actor

TEMPLATE_EXISTS = _("There is already a template with that name.")
#: Who keeps the numbering keeps the templates too (INVOICE-F39).
KEEP = "invoice.manage_series"


def tell_saved(ctx: OperationContext, template: DocumentTemplate) -> None:
    record_event(ctx, events.TEMPLATE_SAVED, {"template_id": str(template.id), "name": template.name})


def _wanted(data: TemplateSaveIn) -> dict:
    blocks = None if data.blocks is None else stored_blocks(data.blocks)
    wanted = {"name": data.name, "color": data.color, "is_default": data.is_default, "blocks": blocks}
    return {**wanted, "notes": data.notes}


def _refuse_taken_name(template: DocumentTemplate, name: str) -> None:
    if DocumentTemplate.objects.filter(name__iexact=name).exclude(pk=template.pk).exists():
        raise Conflict(str(TEMPLATE_EXISTS), code="invoice.template_exists", fields={"name": str(TEMPLATE_EXISTS)})


@operation(
    "invoice.template.save",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=KEEP,
    input=TemplateSaveIn,
    output=TemplateOut,
    ai={
        "asks": {
            "en": (
                "save a template called Renovations in dark red",
                "make the Renovations template the one new quotes start from",
                "rename the Renovations template to Building works",
            ),
            "es": (
                "guarda un modelo que se llame Reformas en granate",
                "haz que los presupuestos nuevos salgan del modelo Reformas",
                "cambia el nombre del modelo Reformas a Obras",
            ),
        },
        "description": "Save a template of quotes and invoices: a new one (no template_id, with its name) or what "
        "changes of one (only what is sent): its name, its colour (#rrggbb), the free blocks and the footer note new "
        "documents start with, and whether new documents start from it (only one does).",
        "risk": "normal",
    },
)
def save_template(ctx: OperationContext, data: TemplateSaveIn) -> dict:
    new = data.template_id is None
    template = DocumentTemplate(created_by=actor(ctx)) if new else find_template(data.template_id, lock=True)
    changes = {field: value for field, value in _wanted(data).items() if value is not None}
    if not new:
        changes = {field: value for field, value in changes.items() if getattr(template, field) != value}
    if "name" in changes:
        _refuse_taken_name(template, changes["name"])
    if changes.get("is_default"):
        DocumentTemplate.objects.filter(is_default=True).exclude(pk=template.pk).update(is_default=False)
    if changes or new:
        for field, value in changes.items():
            setattr(template, field, value)
        template.updated_by = actor(ctx)
        template.save()
        tell_saved(ctx, template)
    return template_detail(ctx.scope, template)


@operation(
    "invoice.template.delete",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=KEEP,
    input=TemplateRefIn,
    output=TemplateDeletedOut,
    ai={
        "asks": {
            "en": (
                "delete the Renovations template",
                "we no longer use the Renovations layout, remove it",
            ),
            "es": (
                "borra el modelo Reformas",
                "ya no usamos el modelo Reformas, quítalo",
            ),
        },
        "description": "Delete a template of quotes and invoices for good. The documents already made keep what they "
        "say.",
        "risk": "high",
    },
)
def delete_template(ctx: OperationContext, data: TemplateRefIn) -> dict:
    template = find_template(data.template_id, lock=True)
    gone = {"id": template.id, "name": template.name}
    template.delete()
    record_event(ctx, events.TEMPLATE_DELETED, {"template_id": str(gone["id"]), "name": gone["name"]})
    return gone
