"""Schemas of the PDF of an invoice (INVOICE-F25) and of a quote (INVOICE-F33), of the copy of the one an email carried
(INVOICE-F43), and of the page they are printed from."""

from ninja import Field, Schema

from base.schemas.assistant import A_HANDED_FILE


class DocumentPdfOut(Schema):
    filename: str = Field(description="The file's name: the document's number.")
    content_type: str = Field(description="The file's type, a PDF.")
    content_base64: str = Field(description="The PDF, in base64.", json_schema_extra=A_HANDED_FILE)


class InvoicePdfOut(DocumentPdfOut):
    """The PDF of an invoice."""


class QuotePdfOut(DocumentPdfOut):
    """The PDF of a quote."""


class EmailCopyOut(DocumentPdfOut):
    """The PDF one email carried, the very file its customer got."""


class DocumentPageOut(Schema):
    """The A4 of an invoice or a quote as its screen shows it: the page its PDF is printed from."""

    html: str = Field(description="The A4, a whole HTML page.")
