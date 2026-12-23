"""What the Invoices list declares for its files (INVOICE-F24): whoever downloads it, and in whatever format, the replaced
ticket is under the same header."""

import pytest

from apps.invoice.downloads import LIST_DOWNLOADS, REPLACES
from apps.invoice.tests.conftest import HUB_DB, ctx_for
from apps.invoice.tests.test_downloaded import csv_of, excel_of, replaced_ticket


def test_the_list_s_files_are_written_from_invoicing_s_own_read():
    download = LIST_DOWNLOADS["invoice.invoice.list"]
    assert (download.read, download.columns) == ("invoice.invoice.downloaded", (("replaces_number", REPLACES),))


@HUB_DB
@pytest.mark.usefixtures("issuer", "nothing_leaves")
@pytest.mark.parametrize(("language", "header"), [("en", "Replaces"), ("es", "Sustituye a")])
def test_the_accountant_s_excel_and_the_csv_head_the_replaced_ticket_alike(language, header):
    ticket, full = replaced_ticket()
    reader = ctx_for("hub_owner", language=language)

    assert [rows[full.number][header] for rows in (excel_of(reader), csv_of(reader))] == [ticket.number] * 2
