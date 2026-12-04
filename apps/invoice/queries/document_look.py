"""The look of the A4 of an invoice or a quote (INVOICE-F39): the colour and the logo of its template as they are today."""

from apps.invoice.models import Invoice
from apps.invoice.models_quote import Quote
from apps.invoice.models_template import DOCUMENT_COLOR, LOGO_FOLDER
from apps.invoice.queries.document_templates import default_template
from base import page_images
from base.queries.business_logo import logo_file


def document_look(document: Invoice | Quote) -> dict:
    """``{"color", "logo"}``: what ``document``'s template gives it, or else the one used for new documents, whatever the
    document is (a ticket, a rectifying invoice and the invoice that replaces a ticket have none). Without any, the
    documents' colour; without a logo of its own, the business's, a ``data:`` image (empty without one)."""
    template = document.template or default_template()
    own_logo = f"{LOGO_FOLDER}{template.logo}" if template is not None and template.logo else ""
    return {
        "color": template.color if template is not None else DOCUMENT_COLOR,
        "logo": page_images.embedded(own_logo or logo_file()),
    }
