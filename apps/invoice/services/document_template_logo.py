"""A template's own logo (INVOICE-F39), uploaded and removed as the business's logo is (``base.business.logo_set``).

The image is kept as every image a business shows to anyone (``base.public_images``), in Invoicing's public folder: the
documents that show it reach the customer. Removing it keeps the file: named by its content, a document cached with its
address still finds it, and another template may show the same one.
"""

from live.context import OperationContext
from live.operations import operation

from apps.invoice import assistant_cards
from apps.invoice.models_template import LOGO_FOLDER, DocumentTemplate
from apps.invoice.queries.document_templates import find_template, template_detail
from apps.invoice.schemas.document_templates import TemplateLogoIn, TemplateOut, TemplateRefIn
from apps.invoice.services.document_templates import KEEP, tell_saved
from apps.invoice.services.writes import actor
from base import public_images


def _change_logo(ctx: OperationContext, template: DocumentTemplate, name: str) -> dict:
    if template.logo != name:
        template.logo = name
        template.updated_by = actor(ctx)
        template.save(update_fields=["logo", "updated_by", "updated_at"])
        tell_saved(ctx, template)
    return template_detail(ctx.scope, template)


@operation(
    "invoice.template.logo_set",
    kind="command",
    permission=KEEP,
    input=TemplateLogoIn,
    output=TemplateOut,
    ai={
        "description": "Give a template of quotes and invoices a logo of its own, from an image the person attached in the "
        "chat: its documents show it in place of the business's logo.",
        "risk": "normal",
        "summary": assistant_cards.logo,
    },
)
def logo_set(ctx: OperationContext, data: TemplateLogoIn) -> dict:
    """Give a template of quotes and invoices a logo of its own, from an image in base64: its documents show it in place
    of the business's logo from now on."""
    template = find_template(data.template_id, lock=True)
    kept = public_images.keep(ctx, LOGO_FOLDER, data)
    return _change_logo(ctx, template, kept.name)


@operation(
    "invoice.template.logo_remove",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=KEEP,
    input=TemplateRefIn,
    output=TemplateOut,
)
def logo_remove(ctx: OperationContext, data: TemplateRefIn) -> dict:
    """Remove the logo of its own that a template of quotes and invoices has: its documents show the business's logo
    again. Nothing changes when it had none."""
    return _change_logo(ctx, find_template(data.template_id, lock=True), "")
