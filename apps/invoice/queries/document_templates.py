"""The business's document templates (INVOICE-F39): the list and one template, with the logo each one shows, and the
one a new quote or manual invoice starts from."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext, Scope
from live.errors import NotFound
from live.operations import operation

from apps.invoice.models_template import LOGO_FOLDER, DocumentTemplate
from apps.invoice.schemas.blocks import BlockIn, stored_blocks
from apps.invoice.schemas.document_templates import TemplateListIn, TemplateListOut, TemplateOut, TemplateRefIn
from base.operations import hub_id
from base.queries.business_logo import logo_url
from base.storage import media_url

TEMPLATE_NOT_FOUND = _("This template does not exist.")
#: Who makes quotes reads the templates to start from (INVOICE-F39).
READ = "invoice.add_quote"


def find_template(template_id, *, lock: bool = False) -> DocumentTemplate:
    rows = DocumentTemplate.objects.select_for_update() if lock else DocumentTemplate.objects
    template = rows.filter(pk=template_id).first()
    if template is None:
        raise NotFound(str(TEMPLATE_NOT_FOUND), code="invoice.template_not_found")
    return template


def new_document(template_id, blocks: list[BlockIn] | None, notes: str | None) -> dict:
    """What a new quote or manual invoice starts with: the template named, else the one used for new documents (none
    without it), and its free blocks and footer note unless the document sends its own."""
    template = find_template(template_id) if template_id is not None else default_template()
    return {
        "template": template,
        "blocks": stored_blocks(blocks) if blocks is not None else (template.blocks if template else []),
        "notes": notes if notes is not None else (template.notes if template else ""),
    }


def default_template() -> DocumentTemplate | None:
    return DocumentTemplate.objects.filter(is_default=True).first()


def template_link(template: DocumentTemplate | None) -> dict | None:
    """A ``TemplateLinkOut`` of the template a document shows the look of."""
    return {"id": template.id, "name": template.name} if template is not None else None


def _logo(scope: Scope, template: DocumentTemplate, business_logo: str) -> dict:
    if template.logo:
        return {"logo_url": media_url(hub_id(scope), f"{LOGO_FOLDER}{template.logo}"), "own_logo": True}
    return {"logo_url": business_logo, "own_logo": False}


def template_row(scope: Scope, template: DocumentTemplate, business_logo: str | None = None) -> dict:
    """A ``TemplateRowOut``; ``business_logo``, the business's logo when the caller has it already."""
    shown = logo_url(scope) if business_logo is None else business_logo
    return {
        "id": template.id,
        "name": template.name,
        "is_default": template.is_default,
        "color": template.color,
        **_logo(scope, template, shown),
    }


def template_detail(scope: Scope, template: DocumentTemplate) -> dict:
    """A ``TemplateOut``: the row and the texts new documents start with."""
    return {**template_row(scope, template), "blocks": template.blocks, "notes": template.notes}


@operation(
    "invoice.template.list",
    kind="query",
    permission=READ,
    input=TemplateListIn,
    output=TemplateListOut,
    ai={
        "asks": {
            "en": (
                "which document templates do we have?",
                "which template do new quotes start from?",
                "what layouts have we saved for our quotes and invoices?",
            ),
            "es": (
                "¿qué modelos de documento tenemos?",
                "¿de qué modelo salen los presupuestos nuevos?",
            ),
        },
        "description": "List the business's templates of quotes and invoices, by name: whether new documents start "
        "from it, its colour and the logo it shows.",
    },
)
def list_templates(ctx: OperationContext, data: TemplateListIn) -> dict:
    """List the business's templates of quotes and invoices by name: whether new documents start from it, its colour and
    the logo it shows."""
    business_logo = logo_url(ctx.scope)
    return {"templates": [template_row(ctx.scope, row, business_logo) for row in DocumentTemplate.objects.all()]}


@operation(
    "invoice.template.get",
    kind="query",
    permission=READ,
    input=TemplateRefIn,
    output=TemplateOut,
    ai={
        "asks": {
            "en": (
                "what texts does the Renovations template bring?",
                "show me the footer note of the Renovations template",
                "read me the texts of the Renovations layout",
            ),
            "es": (
                "¿qué textos trae el modelo Reformas?",
                "enséñame la nota al pie del modelo Reformas",
            ),
        },
        "description": "Get one template by its id: its colour, its logo, the free blocks and the footer note new "
        "documents start with.",
    },
)
def get_template(ctx: OperationContext, data: TemplateRefIn) -> dict:
    """Read one template of quotes and invoices by its id: its name, colour, logo, and the free blocks and footer note
    new documents start with."""
    return template_detail(ctx.scope, find_template(data.template_id))
