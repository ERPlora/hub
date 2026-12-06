"""A panel an app makes one panel per row of a query of its own (``widget_rows``), as Reports does with the blocks put on
the Home: each row's ``id`` ends the panel's key, its ``title`` is the panel's title and the row is the props of the
panel's component. The rest of the panel is the one the app declares."""

import logging

from live.meta import Widget

from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.test_queries_home import ctx, declare, module, modules
from base.tests.test_queries_home import widget_list as panels

__all__ = ["declare", "in_business_a", "modules"]

pytestmark = HUB_DB

ROWS = "stock.board.pinned"


def pinned(**fields):
    return Widget(key="pinned", title="Pinned", icon="ion:home-outline", component="PinnedPanel", framed=False, **fields)


def test_each_row_is_a_panel_of_its_own_with_its_title_and_its_row_as_props(modules, declare):
    declare(ROWS, {"rows": [{"id": "r1", "title": "November", "note": "Sales"}, {"id": "r2", "title": "October"}]})
    modules(module("stock", widgets=[pinned(size="lg")], widget_rows={"pinned": ROWS}))

    first, second = panels(ctx())

    assert first == {
        "key": "stock.pinned.r1",
        "app": "stock",
        "title": "November",
        "icon": "ion:home-outline",
        "category": "Stock",
        "size": "lg",
        "default": False,
        "kind": None,
        "operation": None,
        "params": {"id": "r1", "title": "November", "note": "Sales"},
        "map": {},
        "options": {},
        "component": "PinnedPanel",
        "framed": False,
        "refresh_on": [],
        "live": False,
    }
    assert (second["key"], second["title"], second["params"]) == ("stock.pinned.r2", "October", {"id": "r2", "title": "October"})


def test_without_rows_there_is_no_panel_and_the_others_stay(modules, declare):
    declare(ROWS, {"rows": []})
    modules(module("stock", widgets=[pinned(), Widget(key="today", title="Today", component="Today")], widget_rows={"pinned": ROWS}))

    assert [panel["key"] for panel in panels(ctx())] == ["stock.today"]


def test_a_query_that_fails_leaves_its_panels_out_and_says_so(modules, declare, caplog):
    def broken(context, data):
        raise RuntimeError("boom")

    declare(ROWS, broken)
    modules(module("stock", widgets=[pinned(), Widget(key="today", title="Today", component="Today")], widget_rows={"pinned": ROWS}))

    with caplog.at_level(logging.WARNING, logger="base.home"):
        assert [panel["key"] for panel in panels(ctx())] == ["stock.today"]
    assert "stock.pinned left out, its query stock.board.pinned failed" in caplog.text


def test_without_the_panels_permission_its_query_is_not_asked(modules, declare):
    asked = []
    declare(ROWS, lambda context, data: asked.append(True) or {"rows": [{"id": "r1", "title": "November"}]})
    modules(module("stock", widgets=[pinned(permission="stock.view")], widget_rows={"pinned": ROWS}, permissions=["stock.view"]))

    assert panels(ctx()) == []
    assert asked == []
    assert [panel["key"] for panel in panels(ctx("stock.view"))] == ["stock.pinned.r1"]
