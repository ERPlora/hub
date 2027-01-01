"""Making, changing and deleting the business's document templates (INVOICE-F39). Whoever keeps the numbering keeps them, and at
most one is the one new quotes and invoices start from: making one so takes it from the one that was. Deleting one moves
its documents to the one new documents start from, or to none when it was that one."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation
from live.outbox import record_event

from apps.invoice import events
from apps.invoice.models import Invoice, Quote
from apps.invoice.models_template import DocumentTemplate
from apps.invoice.queries.document_templates import default_template, find_template, template_detail
from apps.invoice.schemas.blocks import stored_blocks
from apps.invoice.schemas.document_templates import (
    TemplateCreateIn,
    TemplateDeletedOut,
    TemplateOut,
    TemplateRefIn,
    TemplateUpdateIn,
)
from apps.invoice.services.writes import actor

TEMPLATE_EXISTS = _("There is already a template with that name.")
#: Who keeps the numbering keeps the templates too (INVOICE-F39).
KEEP = "invoice.manage_series"


def tell_saved(ctx: OperationContext, template: DocumentTemplate) -> None:
    record_event(ctx, events.TEMPLATE_SAVED, {"template_id": str(template.id), "name": template.name})


def _sent(data: TemplateCreateIn | TemplateUpdateIn) -> dict:
    """What ``data`` gives a template, without what it leaves out."""
    blocks = None if data.blocks is None else stored_blocks(data.blocks)
    wanted = {"name": data.name, "color": data.color, "is_default": data.is_default, "blocks": blocks}
    return {field: value for field, value in {**wanted, "notes": data.notes}.items() if value is not None}


def _refuse_taken_name(template: DocumentTemplate, name: str) -> None:
    if DocumentTemplate.objects.filter(name__iexact=name).exclude(pk=template.pk).exists():
        raise Conflict(str(TEMPLATE_EXISTS), code="invoice.template_exists", fields={"name": str(TEMPLATE_EXISTS)})


def _keep(ctx: OperationContext, template: DocumentTemplate, changes: dict) -> dict:
    """``template`` with ``changes``, told; the template it took «used for new documents» from no longer is."""
    if "name" in changes:
        _refuse_taken_name(template, changes["name"])
    if changes.get("is_default"):
        DocumentTemplate.objects.filter(is_default=True).exclude(pk=template.pk).update(is_default=False)
    for field, value in changes.items():
        setattr(template, field, value)
    template.updated_by = actor(ctx)
    template.save()
    tell_saved(ctx, template)
    return template_detail(ctx.scope, template)


@operation(
    "invoice.template.create",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=KEEP,
    input=TemplateCreateIn,
    output=TemplateOut,
    ai={
        "asks": {
            "en": (
                "save a template called Renovations in dark red",
                "add a new layout for our quotes named Renovations",
            ),
            "es": (
                "guarda el modelo Reformas en granate",
                "quiero otro modelo para los presupuestos de reformas",
            ),
        },
        "description": "Make a new template of quotes and invoices, with its name and, if said, its colour (#rrggbb), "
        "the free blocks and the footer note new documents start with, and whether new documents start from it "
        "(only one does).",
        "risk": "normal",
    },
)
def create_template(ctx: OperationContext, data: TemplateCreateIn) -> dict:
    """Make a new template of quotes and invoices, with its name. If said, its colour (#rrggbb), the free blocks and
    footer note new documents start with, and whether new documents start from it (only one does)."""
    return _keep(ctx, DocumentTemplate(created_by=actor(ctx)), _sent(data))


@operation(
    "invoice.template.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=KEEP,
    input=TemplateUpdateIn,
    output=TemplateOut,
    ai={
        "asks": {
            "en": (
                "make the Renovations template the one new quotes start from",
                "rename the Renovations layout to Building works",
            ),
            "es": (
                "haz que los presupuestos nuevos salgan del modelo Reformas",
                "el modelo Reformas que se llame ahora Obras",
            ),
        },
        "description": "Change a template of quotes and invoices (only what is sent): its name, its colour "
        "(#rrggbb), the free blocks and the footer note new documents start with, and whether new documents start "
        "from it (only one does).",
        "risk": "normal",
    },
)
def update_template(ctx: OperationContext, data: TemplateUpdateIn) -> dict:
    """Change a template of quotes and invoices, only in what is sent. That is its name, colour (#rrggbb), the free
    blocks and footer note new documents start with, and whether new documents start from it (only one does)."""
    template = find_template(data.template_id, lock=True)
    changes = {field: value for field, value in _sent(data).items() if getattr(template, field) != value}
    if not changes:
        return template_detail(ctx.scope, template)
    return _keep(ctx, template, changes)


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
        "say and take the logo and colour of the template used for new documents.",
        "risk": "high",
    },
)
def delete_template(ctx: OperationContext, data: TemplateRefIn) -> dict:
    """Delete a template of quotes and invoices for good. The documents already made keep what they say and take the
    logo and colour of the template for new documents."""
    template = find_template(data.template_id, lock=True)
    gone = {"id": template.id, "name": template.name}
    if not template.is_default:
        heir = default_template()
        for documents in (Quote.objects, Invoice.objects):
            documents.filter(template=template).update(template=heir)
    template.delete()  # The documents still on it, those of the one for new documents, keep none (SET_NULL).
    record_event(ctx, events.TEMPLATE_DELETED, {"template_id": str(gone["id"]), "name": gone["name"]})
    return gone
