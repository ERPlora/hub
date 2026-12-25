"""Live queries of the combo app: which events re-run which query.

The list of menus follows the menus; a menu's builder and the till's catalogue follow everything of a
menu and Inventory's product changes (a choice shows its product's name, price and state). ``resolve``
is a calculation, not a list to follow.
"""

import json
from pathlib import Path

import pytest
from live.errors import InvalidPayload
from live.live_registry import live_registry
from live.models import OutboxEvent
from live.outbox import channel_for

from apps.combo import events, services
from apps.tax import events as tax_events
from base.tenancy.context import use_hub

from .conftest import HUB_DB_COMMITTED, A, B, ctx_for, run

EVENTS_SOURCE = Path(events.__file__).read_text()
TAX_EVENTS_SOURCE = Path(tax_events.__file__).read_text()
SERVICES_SOURCE = "".join(path.read_text() for path in sorted(Path(services.__file__).parent.glob("*.py")))

MENU = [events.COMBO_CREATED, events.COMBO_UPDATED, events.COMBO_DELETED]
TREE = [
    *MENU,
    events.GROUP_CREATED,
    events.GROUP_UPDATED,
    events.GROUP_DELETED,
    events.GROUP_REORDERED,
    events.OPTION_CREATED,
    events.OPTION_UPDATED,
    events.OPTION_DELETED,
    events.OPTION_REORDERED,
    "inventory.product.updated",
    "inventory.product.deleted",
    # A product recovered from a separate copy is the same one again (INVENTORY-F34): what showed it gone shows it back.
    "inventory.product.restored",
    # A menu of services, or a choice to take away, is charged at a category Taxes may switch off or on (TAX-F21).
    "tax.category.deactivated",
    "tax.category.activated",
]


def combo_queries():
    return {
        name: on
        for name, on in live_registry.subscribable.items()
        if name.startswith("combo.")
    }


def test_the_registry_is_valid():
    assert live_registry.check() == []


def test_the_lists_and_the_menu_can_be_followed_live():
    assert set(combo_queries()) == {
        "combo.combo.list",
        "combo.combo.get",
        "combo.combo.for_sale",
    }


def test_each_query_and_its_events():
    queries = combo_queries()
    # The list counts the courses of each menu.
    assert queries["combo.combo.list"] == [
        *MENU,
        events.GROUP_CREATED,
        events.GROUP_DELETED,
    ]
    assert queries["combo.combo.get"] == TREE
    assert queries["combo.combo.for_sale"] == TREE


def test_every_event_of_the_app_is_a_literal_of_events_py_recorded_by_a_service():
    for on in combo_queries().values():
        for event in on:
            assert any(f'"{event}"' in source for source in (EVENTS_SOURCE, TAX_EVENTS_SOURCE)), event
    for name, value in vars(events).items():
        if name.isupper() and isinstance(value, str) and value.startswith("combo."):
            assert f"events.{name}" in SERVICES_SOURCE, name


def test_a_product_deleted_in_inventory_re_runs_the_builder_and_the_till():
    affected = live_registry.affected(["inventory.product.deleted"])
    assert {"combo.combo.get", "combo.combo.for_sale"} <= affected
    assert "combo.combo.list" not in affected


def test_a_tax_category_switched_off_or_on_re_runs_the_builder_and_the_till():
    """hub#4378: a menu charged at a category Taxes switches off leaves an open till, and comes back when it is switched
    on, with no reload; its builder says why it is not offered the same way."""
    for event in ("tax.category.deactivated", "tax.category.activated"):
        affected = live_registry.affected([event])
        assert {"combo.combo.get", "combo.combo.for_sale"} <= affected, event
        assert "combo.combo.list" not in affected, event


# A write in hub B reaches B's channel only (real LISTEN sessions, after the COMMIT)


def received(session, timeout=1.0, stop_after=None):
    return [(note.channel, json.loads(note.payload)) for note in session.notifies(timeout=timeout, stop_after=stop_after)]


def noted_for() -> list[tuple[str, str]]:
    """The business each event of the outbox at hand is noted down for: the channel of a notice is the command's, so
    only the row tells an event written down for another business."""
    return list(OutboxEvent.objects.values_list("scope_kind", "scope_key"))


@HUB_DB_COMMITTED
def test_a_menu_written_in_b_notifies_b_only(listen, hub_b):
    on_a, on_b = listen(A), listen(B)
    with use_hub(hub_b):
        run("combo.combo.create", {"name": "Menu B", "price": 900, "supply_kind": "goods"}, ctx_for(scope=B))
        assert noted_for() == [(B.kind, B.key)]
    assert received(on_b, stop_after=1) == [(channel_for(B), {"events": [events.COMBO_CREATED]})]
    assert received(on_a, timeout=0.3) == []
    # Positive control: the same listener of A hears a menu written in A.
    run("combo.combo.create", {"name": "Menu A", "price": 900, "supply_kind": "goods"}, ctx_for(scope=A))
    assert received(on_a, stop_after=1) == [(channel_for(A), {"events": [events.COMBO_CREATED]})]
    assert noted_for() == [(A.kind, A.key)]


@HUB_DB_COMMITTED
def test_a_refused_write_notifies_nobody(listen):
    on_a = listen(A)
    with pytest.raises(InvalidPayload):
        run("combo.combo.create", {"name": "Menu", "price": 1350}, ctx_for(scope=A))
    assert received(on_a, timeout=0.3) == []
