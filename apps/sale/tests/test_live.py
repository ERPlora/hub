"""Live queries of the sale app: which events re-run which screen."""

from pathlib import Path

from live.live_registry import live_registry

from apps.sale import events
from apps.sale import live as sale_live
from base import events as base_events

EVENTS_SOURCE = Path(events.__file__).read_text()


def sale_queries():
    return {
        name: on
        for name, on in live_registry.subscribable.items()
        if name.startswith("sale.")
    }


def test_the_registry_is_valid():
    assert live_registry.check() == []


def test_the_live_queries():
    assert set(sale_queries()) == {
        "sale.sale.list",
        "sale.sale.get",
        "sale.sale.stats",
        "sale.sale.today",
        "sale.sale.last_7_days",
        "sale.sale.by_staff",
        "sale.order.list",
        "sale.order.get",
        "sale.checkout.preview",
        "sale.checkout.steps",
        "sale.payment_method.list",
        "sale.settings.get",
        "sale.pos_settings.get",
        "sale.letterhead.get",
        "sale.department.list",
        "sale.quick_note.list",
        "sale.refund.options",
        "sale.refund.list",
        "sale.email.list",
    }


def test_every_event_is_a_literal_of_an_events_module():
    """But those the steps of the charge name, and only on the steps of the charge: the app metadata check finds them
    declared (live.E012)."""
    tax_events = Path(__file__).parents[2].joinpath("tax", "events.py").read_text()
    platform_events = Path(base_events.__file__).read_text()
    for name, on in sale_queries().items():
        named_by_steps = sale_live.ASKED if name == "sale.checkout.steps" else set()
        for event in set(on) - named_by_steps:
            assert any(f'"{event}"' in source for source in (EVENTS_SOURCE, tax_events, platform_events)), event


def test_what_makes_a_business_ask_for_a_step_re_runs_the_steps_of_the_charge():
    """The events each step names in ``refresh_on`` (Tips' settings: «Ask for a tip at the charge»)."""
    assert "sale.checkout.steps" in live_registry.affected(["tip.settings.updated"])


def test_an_app_turned_on_or_off_re_runs_the_steps_of_the_charge_and_nothing_else_of_sales():
    for event in ("base.app.enabled", "base.app.disabled", "base.hub.state_applied"):
        assert {name for name in live_registry.affected([event]) if name.startswith("sale.")} == {"sale.checkout.steps"}


def test_a_charge_re_runs_the_sales_the_figures_and_the_checks():
    affected = live_registry.affected([events.SALE_COMPLETED])
    assert affected >= {
        "sale.sale.list",
        "sale.sale.stats",
        "sale.sale.today",
        "sale.order.list",
        "sale.order.get",
        "sale.checkout.preview",
    }
    assert "sale.quick_note.list" not in affected


def test_a_change_of_territory_re_runs_the_figures_a_period_without_sales_names_by_it():
    assert "sale.sale.stats" in live_registry.affected(["tax.settings.updated"])


def test_a_change_of_the_check_re_runs_the_check_and_its_preview_but_not_the_sales():
    affected = live_registry.affected([events.ORDER_CHANGED])
    assert affected >= {"sale.order.get", "sale.order.list", "sale.checkout.preview"}
    assert "sale.sale.list" not in affected


def test_a_new_tax_rule_re_runs_the_preview_and_the_departments():
    affected = live_registry.affected(["tax.rule.created"])
    assert {"sale.checkout.preview", "sale.department.list"} <= affected


def test_the_settings_re_run_the_methods_allowed_and_the_preview():
    affected = live_registry.affected([events.SETTINGS_UPDATED])
    assert {
        "sale.settings.get",
        "sale.pos_settings.get",
        "sale.payment_method.list",
        "sale.checkout.preview",
    } <= affected



def test_a_line_that_paid_for_a_voucher_re_runs_who_it_counts_for_and_no_money_figure():
    # SALE-F28: it moves no money: the figures of what was charged do not re-run for it.
    queries = sale_queries()
    assert "sale.sale.voucher_line_changed" in queries["sale.sale.by_staff"]
    for money in ("sale.sale.stats", "sale.sale.today", "sale.sale.last_7_days"):
        assert "sale.sale.voucher_line_changed" not in queries[money]


def test_a_session_spent_outside_the_till_re_runs_who_it_counts_for_and_no_money_figure():
    # SALE-F28, SERVICE-F21: a session no line carries moves no money either.
    queries = sale_queries()
    assert "sale.voucher_session.recorded" in queries["sale.sale.by_staff"]
    for money in ("sale.sale.stats", "sale.sale.today", "sale.sale.last_7_days"):
        assert "sale.voucher_session.recorded" not in queries[money]


def test_a_rectifying_invoice_issued_later_re_runs_the_period_figures_whose_tax_it_takes_off():
    # SALE-F28: a refund takes its tax off when its rectifying invoice is issued, at once or later («Issue now»).
    assert "sale.sale.stats" in live_registry.affected([events.SALE_INVOICED])
