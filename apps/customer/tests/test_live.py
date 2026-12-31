"""Live queries of the customer app: which events re-run which query after the COMMIT."""

import re
from pathlib import Path

from live.live_registry import live_registry

from apps.customer import events, services
from base.events import CUSTOM_FIELD_EVENTS

E = events
SERVICES_SOURCE = "".join(path.read_text() for path in sorted(Path(services.__file__).parent.glob("*.py")))
#: A card that leaves the lists (deleted, merged into another or erased) or comes back to them (restored, CUSTOMER-F33).
CARD_IN_OR_OUT = [E.CUSTOMER_DELETED, E.CUSTOMER_MERGED, E.CUSTOMER_ERASED, E.CUSTOMER_RESTORED]

EXPECTED = {
    "customer.customer.list": [
        E.CUSTOMER_CREATED,
        E.CUSTOMER_UPDATED,
        *CARD_IN_OR_OUT,
        E.PURCHASE_RECORDED,
        E.PURCHASE_VOIDED,
        E.PURCHASE_REFUNDED,
    ],
    "customer.customer.detail": [
        E.CUSTOMER_UPDATED,
        E.CUSTOMER_GROUPS_CHANGED,
        E.CUSTOMER_TAGS_CHANGED,
        *CARD_IN_OR_OUT,
        E.CONSENT_GRANTED,
        E.CONSENT_WITHDRAWN,
        E.PURCHASE_RECORDED,
        E.PURCHASE_VOIDED,
        E.PURCHASE_REFUNDED,
        E.GROUP_DELETED,
        E.TAG_DELETED,
        *CUSTOM_FIELD_EVENTS,
    ],
    "customer.customer.stats": [
        E.CUSTOMER_CREATED,
        E.CUSTOMER_UPDATED,
        *CARD_IN_OR_OUT,
        E.PURCHASE_RECORDED,
        E.PURCHASE_VOIDED,
        E.PURCHASE_REFUNDED,
    ],
    "customer.group.list": [
        E.GROUP_CREATED,
        E.GROUP_UPDATED,
        E.GROUP_DELETED,
        E.CUSTOMER_GROUPS_CHANGED,
        *CARD_IN_OR_OUT,
    ],
    "customer.tag.list": [
        E.TAG_CREATED,
        E.TAG_UPDATED,
        E.TAG_DELETED,
        E.CUSTOMER_TAGS_CHANGED,
        *CARD_IN_OR_OUT,
    ],
    "customer.activity.list": [
        E.NOTE_ADDED,
        E.ACTIVITY_RECORDED,
        E.CONSENT_GRANTED,
        E.CONSENT_WITHDRAWN,
        E.PURCHASE_RECORDED,
        E.PURCHASE_VOIDED,
        E.PURCHASE_REFUNDED,
        E.HEALTH_CONSENT_GRANTED,
        E.HEALTH_CONSENT_WITHDRAWN,
        E.HEALTH_UPDATED,
        *CARD_IN_OR_OUT,
    ],
    "customer.purchase.list": [E.PURCHASE_RECORDED, E.PURCHASE_VOIDED, E.PURCHASE_REFUNDED, *CARD_IN_OR_OUT],
    "customer.purchase.divergences": [
        E.PURCHASE_RECORDED,
        E.PURCHASE_VOIDED,
        E.PURCHASE_REFUNDED,
        *CARD_IN_OR_OUT,
    ],
    "customer.consent.state": [
        E.CONSENT_GRANTED,
        E.CONSENT_WITHDRAWN,
        E.HEALTH_CONSENT_GRANTED,
        E.HEALTH_CONSENT_WITHDRAWN,
        *CARD_IN_OR_OUT,
    ],
    "customer.consent.history": [
        E.CONSENT_GRANTED,
        E.CONSENT_WITHDRAWN,
        E.HEALTH_CONSENT_GRANTED,
        E.HEALTH_CONSENT_WITHDRAWN,
        *CARD_IN_OR_OUT,
    ],
    "customer.order.customer": [E.ORDER_LINKED, E.ORDER_UNLINKED, *CARD_IN_OR_OUT],
    # A linked check charged is said by its sale's number from then on: the charge recorded on the card re-runs it.
    "customer.order.list": [
        E.ORDER_LINKED,
        E.ORDER_UNLINKED,
        *CARD_IN_OR_OUT,
        E.PURCHASE_RECORDED,
        E.PURCHASE_VOIDED,
        E.PURCHASE_REFUNDED,
    ],
    "customer.health.detail": [
        E.HEALTH_CONSENT_GRANTED,
        E.HEALTH_CONSENT_WITHDRAWN,
        E.HEALTH_UPDATED,
        *CARD_IN_OR_OUT,
    ],
}


def customer_queries():
    return {
        name: on
        for name, on in live_registry.subscribable.items()
        if name.startswith("customer.")
    }


def test_the_registry_is_valid():
    assert live_registry.check() == []


def test_each_live_query_and_its_events():
    assert customer_queries() == EXPECTED


def test_the_lookup_by_phone_and_the_export_are_not_live():
    # One-off reads: the till asks by_phone once, and the export is a file, not a screen.
    assert {"customer.customer.by_phone", "customer.customer.export"}.isdisjoint(
        customer_queries()
    )


def test_every_cited_event_is_recorded_by_a_service():
    recorded = set(re.findall(r"events\.([A-Z_]+)", SERVICES_SOURCE))
    for on in customer_queries().values():
        for event in set(on) - set(CUSTOM_FIELD_EVENTS):  # the platform records its own
            assert event in events.ALL, event
            name = next(
                constant for constant, value in vars(events).items() if value == event
            )
            assert name in recorded, event


def test_every_event_re_runs_some_query():
    cited = {event for on in customer_queries().values() for event in on}
    assert set(events.ALL) == cited - set(CUSTOM_FIELD_EVENTS)


def test_a_note_re_runs_the_timeline_but_not_the_card():
    affected = live_registry.affected([E.NOTE_ADDED])
    assert (
        "customer.activity.list" in affected
        and "customer.customer.detail" not in affected
    )
