"""The two settings that let the receipt leave the till without paper: «Send the receipt by email» and «Share the
receipt». Both start off, the manager turns them on in the till settings and whoever sells reads them with the rest of
what the till needs, through ``sale.pos_settings.get``."""

import pytest
from django.db import connections
from live.operations import current_alias

from apps.sale.models.settings import Settings
from apps.sale.tests.conftest import HUB_DB, ctx_for, run

pytestmark = HUB_DB

SWITCHES = ("enable_receipt_email", "enable_receipt_share")
EMPLOYEE = "hub_employee"


def test_both_start_off():
    settings = Settings()
    assert (settings.enable_receipt_email, settings.enable_receipt_share) == (False, False)


def test_the_till_reads_both_off_before_anyone_saves_the_settings():
    seen = run("sale.pos_settings.get", {}, ctx_for(EMPLOYEE))
    assert (seen.enable_receipt_email, seen.enable_receipt_share) == (False, False)


@pytest.mark.parametrize("switch", SWITCHES)
def test_the_manager_turns_one_on_and_the_till_reads_it_without_the_other(switch):
    (other,) = set(SWITCHES) - {switch}
    saved = run("sale.settings.update", {switch: True})
    assert (getattr(saved, switch), getattr(saved, other)) == (True, False)
    seen = run("sale.pos_settings.get", {}, ctx_for(EMPLOYEE))
    assert (getattr(seen, switch), getattr(seen, other)) == (True, False)
    assert getattr(run("sale.settings.get"), switch) is True


@pytest.mark.parametrize("switch", SWITCHES)
def test_a_row_the_code_of_before_inserts_has_them_off(switch):
    """The column carries its default in the database: an INSERT that does not name it gets it off."""
    with connections[current_alias()].cursor() as cursor:
        cursor.execute(
            "INSERT INTO sale_settings (id, singleton, allow_cash, allow_card, allow_transfer, show_products, "
            "show_services, require_customer, allow_discounts, max_discount_percent, enable_parked_tickets, "
            "default_tax_included, auto_invoice_with_tax_id, default_document_type, receipt_header, receipt_footer, "
            "receipt_footer_image, receipt_marketing_url, receipt_marketing_text, updated_at, updated_by) VALUES "
            "(gen_random_uuid(), true, true, true, false, true, true, false, true, 100, true, true, false, 'ticket', '', '', "
            "'', '', '', now(), '')"
        )
    assert getattr(Settings.objects.get(), switch) is False
