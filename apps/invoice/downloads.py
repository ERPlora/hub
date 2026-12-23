"""What the files of the Invoices list say of a full invoice that replaced a ticket (INVOICE-F24)."""

from django.utils.translation import pgettext_lazy

from base.list_downloads import ListDownload

REPLACES = pgettext_lazy("invoice export", "Replaces")

LIST_DOWNLOADS = {
    "invoice.invoice.list": ListDownload("invoice.invoice.downloaded", columns=(("replaces_number", REPLACES),)),
}
