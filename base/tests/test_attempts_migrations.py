"""The migrations that give a record its attempt (``base.attempts.Attempted``), both ways, on a business's own database
cloned from the template and through the migrator's alias, as ``migrate_hubs`` runs them. Forward, the table takes the
two columns, with no attempt for what was made before; back, both go and nothing else changes."""

import pytest

from apps.whatsapp_inbox.tests.test_migrations import database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

ATTEMPT = {"attempt_key", "attempt_digest"}


def columns(database, table: str) -> dict[str, bool]:
    """Each column of ``table`` and whether it may be empty."""
    with database.cursor() as cursor:
        return {column.name: column.null_ok for column in database.introspection.get_table_description(cursor, table)}


@pytest.mark.parametrize(
    ("app", "before", "after", "table"),
    [
        ("invoice", "0028_line_unit", "0029_attempt_key", "invoice_invoice"),
        ("invoice", "0028_line_unit", "0029_attempt_key", "invoice_quote"),
        ("customer", "0008_custom_data", "0009_attempt_key", "customer_customer"),
        ("sales_order", "0001_initial", "0002_attempt_key", "sales_order_salesorder"),
        ("cash_register", "0006_custom_data", "0007_attempt_key", "cash_register_movement"),
        ("cash_register", "0006_custom_data", "0007_attempt_key", "cash_register_count"),
        ("service", "0010_custom_data", "0011_attempt_key", "service_service"),
        ("service", "0010_custom_data", "0011_attempt_key", "service_redemption"),
        ("service", "0010_custom_data", "0011_attempt_key", "service_grantadjustment"),
        ("inventory", "0011_document_number_receipt", "0012_attempt_key", "inventory_product"),
        ("inventory", "0011_document_number_receipt", "0012_attempt_key", "inventory_category"),
        ("inventory", "0011_document_number_receipt", "0012_attempt_key", "inventory_stockmovement"),
        ("task", "0003_custom_data", "0004_attempt_key", "task_task"),
        ("task", "0003_custom_data", "0004_attempt_key", "task_comment"),
        ("tip", "0006_tip_shift_day", "0007_attempt_key", "tip_tip"),
        ("tip", "0006_tip_shift_day", "0007_attempt_key", "tip_payout"),
        ("staff", "0007_custom_data", "0008_attempt_key", "staff_member"),
        ("online_booking", "0004_custom_data", "0005_attempt_key", "online_booking_booking"),
        ("kitchen", "0007_ticket_said_label", "0008_attempt_key", "kitchen_ticket"),
        ("combo", "0006_custom_data", "0007_attempt_key", "combo_combo"),
        ("reservation", "0004_custom_data", "0005_attempt_key", "reservation_reservation"),
        ("reservation", "0004_custom_data", "0005_attempt_key", "reservation_waitlistentry"),
        ("staff", "0008_attempt_key", "0009_schedule_attempt_key", "staff_schedule"),
        ("sale", "0030_orderline_appointment", "0031_orderline_attempt_key", "sale_orderline"),
        ("sale", "0031_orderline_attempt_key", "0032_department_quick_note_attempt_key", "sale_department"),
        ("sale", "0031_orderline_attempt_key", "0032_department_quick_note_attempt_key", "sale_quicknote"),
        ("appointment", "0010_forget_erased_names", "0011_attempt_key", "appointment_recurring"),
        ("appointment", "0010_forget_erased_names", "0011_attempt_key", "appointment_blockedtime"),
        ("online_order", "0011_order_cancelled_by_the_customer", "0012_order_attempt_key", "online_order_order"),
        ("customer", "0009_attempt_key", "0010_activity_attempt_key", "customer_activity"),
        ("flow", "0011_flow_without_search_text", "0012_attempt_key", "flow_flow"),
        ("flow", "0011_flow_without_search_text", "0012_attempt_key", "flow_flowrun"),
    ],
)
def test_the_table_takes_its_attempt_and_the_reverse_takes_it_away(database, app, before, after, table):
    migrate(database, [(app, before)])
    without = columns(database, table)
    # A tip already kept the key of its charge's attempt, not what the attempt sent.
    assert ATTEMPT & set(without) == ({"attempt_key"} if table == "tip_tip" else set())

    migrate(database, [(app, after)])
    with_it = columns(database, table)
    assert set(with_it) == set(without) | ATTEMPT
    assert with_it["attempt_key"]

    migrate(database, [(app, before)])
    assert columns(database, table) == without
