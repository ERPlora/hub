"""Live queries of the service app: which events re-run which query after the COMMIT.

The checks (void_check, adjust_check, redeem_check) are asked at the moment of acting: not followed.
"""

from pathlib import Path

from live.live_registry import live_registry
from live.operations import get

from apps.service import events
from base.events import CUSTOM_FIELD_EVENTS

EVENTS_SOURCE = Path(events.__file__).read_text()
SERVICE = events.SERVICE_EVENTS
CATEGORY_SHOWN = [events.CATEGORY_UPDATED, events.CATEGORY_DELETED]
STAFF = [
    "staff.member.created",
    "staff.member.updated",
    "staff.member.deactivated",
    "staff.member.terminated",
]
CUSTOMER_GONE = [
    "customer.customer.deleted",
    "customer.customer.erased",
    "customer.customer.merged",
]
#: A card back from the separate copy (CUSTOMER-F33) shows her name again where it showed its deletion.
CUSTOMER_NAMED = [*CUSTOMER_GONE, "customer.customer.restored", "customer.customer.updated"]
#: Taxes switching a category off or on decides whether the services that carry it can be charged (TAX-F21).
TAX_SWITCH = ["tax.category.deactivated", "tax.category.activated"]


def service_queries():
    return {
        name: on
        for name, on in live_registry.subscribable.items()
        if name.startswith("service.")
    }


def test_the_registry_is_valid():
    assert live_registry.check() == []


def test_each_live_query_and_its_events():
    assert service_queries() == {
        "service.service.list": [*SERVICE, *CATEGORY_SHOWN, *TAX_SWITCH],
        "service.service.get": [*SERVICE, *CATEGORY_SHOWN, *TAX_SWITCH, *CUSTOM_FIELD_EVENTS],
        "service.service.list_for_sale": [*SERVICE, *CATEGORY_SHOWN, *TAX_SWITCH],
        "service.catalog.status": [*SERVICE, *TAX_SWITCH],
        "service.category.list": [*events.CATEGORY_EVENTS, *SERVICE],
        "service.category.get": [*events.CATEGORY_EVENTS, *SERVICE],
        "service.settings.get": [events.SETTINGS_UPDATED],
        "service.assignment.list": [*events.ASSIGNMENT_EVENTS, *SERVICE, *STAFF],
        "service.assignment.eligible": [*events.ASSIGNMENT_EVENTS, *SERVICE, *STAFF],
        "service.package.list": [
            *events.PACKAGE_EVENTS,
            events.GRANT_GRANTED,
            *SERVICE,
        ],
        "service.package.get": [*events.PACKAGE_EVENTS, events.GRANT_GRANTED, *SERVICE],
        "service.grant.list": [
            *events.GRANT_EVENTS,
            *events.SESSION_EVENTS,
            *events.PACKAGE_EVENTS,
            *CUSTOMER_NAMED,
        ],
        "service.grant.list_orphans": [
            *events.GRANT_EVENTS,
            *events.SESSION_EVENTS,
            *events.PACKAGE_EVENTS,
            *CUSTOMER_NAMED,
        ],
        "service.grant.tender_options": [
            *events.GRANT_EVENTS,
            *events.SESSION_EVENTS,
            *events.PACKAGE_EVENTS,
            *CUSTOMER_NAMED,
        ],
        "service.movement.list": [
            *events.GRANT_EVENTS,
            *events.SESSION_EVENTS,
            events.SERVICE_UPDATED,
            *CUSTOMER_NAMED,
            *events.STAFF_MEMBER_EVENTS,
        ],
    }


def test_every_live_query_is_a_read_with_a_permission():
    for name in service_queries():
        op = get(name)
        assert (op.kind, op.permission is not None) == ("query", True), name


def test_every_own_event_is_a_literal_of_events_py():
    for on in service_queries().values():
        for event in on:
            if event.startswith("service."):
                assert f'"{event}"' in EVENTS_SOURCE, event


def test_a_tax_category_switched_off_or_on_re_runs_what_the_till_and_the_services_show_of_it():
    """hub#4378: an open till marks, and sells again, the services of a category Taxes switches off or back on, with no
    reload; the services list, a service's detail and the catalogue's count say it the same way."""
    for event in TAX_SWITCH:
        assert live_registry.affected([event]) >= {
            "service.service.list",
            "service.service.get",
            "service.service.list_for_sale",
            "service.catalog.status",
        }, event


def test_a_session_spent_re_runs_the_vouchers_sold_and_the_movements_but_not_the_catalog():
    affected = live_registry.affected([events.GRANT_REDEEMED])
    assert {
        "service.grant.list",
        "service.grant.list_orphans",
        "service.movement.list",
    } <= affected
    assert "service.service.list" not in affected


def test_a_professional_renamed_re_runs_the_movements_that_name_her():
    # hub#1236: a session of the movements says who did it, as it says its customer.
    assert "service.movement.list" in live_registry.affected(["staff.member.updated"])


def test_a_professional_leaving_re_runs_who_performs_each_service():
    assert {
        "service.assignment.list",
        "service.assignment.eligible",
    } <= live_registry.affected(["staff.member.terminated"])


def test_every_step_of_a_session_of_the_till_re_runs_the_balances_and_the_options():
    for event in events.SESSION_EVENTS:
        assert {
            "service.grant.list",
            "service.grant.list_orphans",
            "service.grant.tender_options",
            "service.movement.list",
        } <= live_registry.affected([event]), event


def test_a_card_recovered_from_the_separate_copy_repaints_her_vouchers_and_the_vouchers_with_no_customer():
    """hub#1324: as a deletion moves her vouchers to «Vouchers with no customer», the same card back moves them
    to her name again on an open screen at once (SERVICE-F29, F30)."""
    assert live_registry.affected(["customer.customer.restored"]) >= {
        "service.grant.list",
        "service.grant.list_orphans",
        "service.grant.tender_options",
        "service.movement.list",
    }
