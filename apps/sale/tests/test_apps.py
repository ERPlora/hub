"""The sale app declares its module metadata, its menu entries, its permissions, what each role gets and its panels
of the Home."""


import pytest
from django.apps import apps
from django.conf import settings
from django.utils import translation
from live.live_registry import live_registry
from base.tests.shell_icons import shell_icon_registry
from live.meta import (
    Category,
    LiveAppConfig,
    Nav,
    Widget,
    module_configs,
    permissions_for_role,
)
from base.tenancy.tests.business import HUB_DB
from base.tests import help_videos

PERMISSIONS = [
    "sale.view_sale",
    "sale.add_sale",
    "sale.take_payment",
    "sale.sell_open_price",
    "sale.discount_over_limit",
    "sale.void_sale",
    "sale.refund_sale",
    "sale.view_paymentmethod",
    "sale.add_paymentmethod",
    "sale.view_all_sales",
    "sale.manage_settings",
]


def sale():
    return apps.get_app_config("sale")


def test_sale_is_an_installed_live_app():
    config = sale()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.sale"
    assert "apps.sale" in settings.INSTALLED_APPS


def test_it_requires_tax_customer_and_invoice_but_not_inventory():
    # Every line is priced with tax's rules and a sale keeps its customer's card (a foreign key). Every charge, void and
    # refund comes out with its fiscal document, which Invoicing issues when Sales asks it by name.
    # Inventory is optional: the till sells services and open prices without it, a line keeps a copy of its product, and
    # inventory moves the stock by reacting to the sale.
    assert sale().requires == ["tax", "customer", "invoice"]


def test_sale_is_a_free_module_of_the_sales_group():
    config = sale()
    assert config.kind == "app"
    assert config in module_configs()
    assert config.category is Category.SALES
    assert config.premium is False
    assert config.icon == "ion:cart-outline"


def test_sale_is_in_the_store_and_in_both_verticals():
    config = sale()
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)
    assert config.verticals == ["hair_salon", "restaurant"]
    assert config.listed is True


def test_permissions():
    # The product's fifteen, but for the four no operation asks for (delete_sale, change_sale,
    # change_paymentmethod, delete_paymentmethod) and with `discount.over_limit` as one action. Seeing the whole
    # business's figures is base's «View business totals», not a permission of Sales.
    assert list(sale().permissions) == PERMISSIONS


def test_the_figures_open_to_whoever_reads_the_sales():
    # What they add up is the caller's own sales or the whole business's (``SALES.counted``), never more than the
    # sales list opens, so reading the sales is all they ask.
    from live.operations import registry

    figures = ("sale.sale.stats", "sale.sale.today", "sale.sale.last_7_days", "sale.sale.by_staff")
    assert {name: registry[name].permission for name in figures} == dict.fromkeys(figures, "sale.view_sale")


def test_roles_are_the_customer_roles_with_the_hub_prefix():
    assert set(sale().role_permissions) == {
        "hub_owner",
        "hub_admin",
        "hub_manager",
        "hub_employee",
        "hub_accountant",
    }


def test_roles():
    config = sale()
    for role in ("hub_owner", "hub_admin", "hub_manager"):
        assert permissions_for_role([config], role) == set(PERMISSIONS), role
    # The old cashier (the employee who also charges) is the employee now: it builds the check,
    # charges it and reads its own sales and their figures; everyone's, voiding, refunding and settings are the
    # manager's.
    assert permissions_for_role([config], "hub_employee") == {
        "sale.view_sale",
        "sale.add_sale",
        "sale.take_payment",
        "sale.view_paymentmethod",
    }
    # The accountancy firm reads everyone's sales and how they were paid; it never builds a check nor charges.
    assert permissions_for_role([config], "hub_accountant") == {
        "sale.view_sale",
        "sale.view_all_sales",
        "sale.view_paymentmethod",
    }


def test_navigation_is_the_old_four_tabs_and_the_settings():
    # Registered icons only: the old `storefront` (filled) and `chatbubble-ellipses-outline` wait in
    # UI-REQUESTS.md. The settings were a tab the old hub added; here they are the app's own page.
    entries = sale().navigation
    assert all(isinstance(entry, Nav) for entry in entries)
    assert [
        (entry.id, str(entry.label), entry.path, entry.icon) for entry in entries
    ] == [
        ("pos", "Sell", "/sale/pos", "ion:storefront-outline"),
        ("sales", "Sales", "/sale/sales", "ion:cart-outline"),
        ("quick_notes", "Quick notes", "/sale/quick-notes", "ion:chatbubbles-outline"),
        ("departments", "Sections", "/sale/departments", "ion:grid-outline"),
        ("settings", "Settings", "/sale/settings", "ion:settings-outline"),
    ]


def test_every_operation_is_described_for_the_assistant():
    # The assistant uses the app by voice and text with the user's own session: it sees every
    # operation but the reactions only the system runs and the steps of Services' grant of a voucher
    # and of a session spent outside the till (asked directly, a line would pay for a voucher nobody
    # granted, a professional would count a session nobody spent), the note of a bill the device printed
    # (the assistant prints only through a printer), the steps of the charge sheet (its own layout: each step
    # writes through its own app), what an app that charges online asks for and the methods of the sales list's
    # filter (the assistant reads the ones of the charge sheet), the receipt as a PDF (the receipt's window shares or
    # sends it; the assistant reprints the receipt), the lines of the sales (what sells most is asked in a
    # Reports notebook, over every line), the names of many checks at once (another app's page of checks; the model
    # names a check from its own reads), what a write takes by the words a person said, found as the write finds it
    # for its card and its check (hub#3364), the section and the quick note a link to their window reads by their id
    # (the model finds them in their list), the receipt's email (the button of its window, which follows how it ends,
    # and the delivery and the sweep the system runs), and a write says how risky it is (high: money moves or a sale
    # is corrected); a read never asks to confirm.
    from live.operations import AI, INTERNAL, Hidden, registry

    ops = {name: op for name, op in registry.items() if name.startswith("sale.")}
    assert ops.pop("sale.record.get").ai == Hidden(reason="system")
    internal = {name for name, op in ops.items() if op.ai_spec() is INTERNAL}
    assert internal == {
        "sale.checkout.steps",
        "sale.customer.reassign",
        "sale.department.find",
        "sale.department.get",
        "sale.email.claim",
        "sale.email.forget_customer",
        "sale.email.list",
        "sale.email.next_resume",
        "sale.email.record",
        "sale.email.resume",
        "sale.email.send",
        "sale.order.check_void",
        "sale.order.names",
        "sale.order.note_bill",
        "sale.order.note_customer",
        "sale.order_line.check",
        "sale.order_line.department",
        "sale.order_line.dish",
        "sale.order_line.menu",
        "sale.order_line.service",
        "sale.payment_method.ensure_online",
        "sale.payment_method.find",
        "sale.quick_note.find",
        "sale.quick_note.get",
        "sale.receipt_code.resolve",
        "sale.refund.get",
        "sale.refund.invoice_source",
        "sale.sale.customer",
        "sale.sale.invoice_source",
        "sale.sale.of_appointment",
        "sale.sale.payment_methods",
        "sale.sale.pdf",
        "sale.sale.record_invoice",
        "sale.sale.voucher_sold",
        "sale.sale.voucher_unsold",
        "sale.sale_line.list",
        "sale.voucher_session.record",
    }
    for name, op in ops.items():
        if name in internal:
            continue
        tool = op.ai_spec()  # a write with its own card declares a dict, read as the tool it describes
        assert isinstance(tool, AI) and tool.description.strip(), name
        if op.kind == "command":
            assert tool.risk in {"normal", "high"}, name
        else:
            assert tool.risk == "normal", name


def test_the_money_and_fiscal_writes_are_high_risk():
    from live.assistant import risk
    from live.operations import registry

    high = {
        name
        for name, op in registry.items()
        if name.startswith("sale.") and risk(op) == "high"
    }
    assert {
        "sale.sale.complete",
        "sale.sale.complete_over_limit",
        "sale.sale.void",
        "sale.sale.refund",
        "sale.sale.issue_documents",
        "sale.order.void",
        "sale.order.void_line",
        "sale.order.set_discount",
        "sale.order.set_discount_over_limit",
        "sale.order.set_line_discount",
        "sale.order.set_line_discount_over_limit",
    } <= high


# ── The Home's hooks ────────────────────────────────────────────────────────────────────────────────

FIGURES = ["sale.sale.completed", "sale.sale.voided", "sale.sale.refunded"]
SALES = [*FIGURES, "sale.sale.reassigned", "sale.sale.invoiced"]


def test_the_homes_panels_are_the_old_sales_dashboards_four():
    """The old module's four panels of the dashboard (its module.json ``widgets``): today's sales and tickets on
    by default, the last seven days and the recent activity to turn on, each on a query of the queries package."""
    panels = sale().widgets
    assert all(isinstance(panel, Widget) for panel in panels)
    assert [
        (
            panel.key,
            panel.kind,
            panel.operation,
            panel.size,
            panel.default,
            panel.permission,
            dict(panel.params),
            dict(panel.map),
            dict(panel.options),
        )
        for panel in panels
    ] == [
        (
            "today",
            "kpi",
            "sale.sale.today",
            "sm",
            True,
            "sale.view_sale",
            {},
            {"value": "total"},
            {"format": "currency", "tone": 1},
        ),
        (
            "tickets_today",
            "kpi",
            "sale.sale.today",
            "sm",
            True,
            "sale.view_sale",
            {},
            {"value": "tickets"},
            {"format": "number", "tone": 2},
        ),
        (
            "last_7_days",
            "chart",
            "sale.sale.last_7_days",
            "lg",
            False,
            "sale.view_sale",
            {},
            {"label": "day", "value": "total"},
            {"format": "currency"},
        ),
        (
            "recent_activity",
            "timeline",
            "sale.sale.list",
            "md",
            False,
            "sale.view_sale",
            {"limit": 8, "sort": "created_at", "dir": "desc"},
            {"title": "number", "description": "customer_name", "time": "created_at"},
            {},
        ),
    ]
    # Every business that sells: the old panels named the three sectors Sales sold in, which were all of them.
    assert all(not panel.verticals and panel.component is None for panel in panels)


def test_the_panels_are_titled_in_english_and_in_spanish_as_the_old_ones():
    with translation.override("en"):
        english = [str(panel.title) for panel in sale().widgets]
    with translation.override("es"):
        spanish = [str(panel.title) for panel in sale().widgets]
    assert english == [
        "Today's sales",
        "Today's tickets",
        "Sales, last 7 days",
        "Recent activity",
    ]
    assert spanish == [
        "Ventas hoy",
        "Tiques hoy",
        "Ventas últimos 7 días",
        "Actividad reciente",
    ]


def test_each_panel_is_refreshed_by_the_events_that_re_run_its_query():
    """The figures move with a charge, a void or a refund; the activity also with what changes a sale's row (its
    customer's card merged into another, the invoice that gives it its number): what live.py re-runs each on."""
    panels = {panel.key: panel for panel in sale().widgets}
    assert {key: list(panel.refresh_on) for key, panel in panels.items()} == {
        "today": FIGURES,
        "tickets_today": FIGURES,
        "last_7_days": FIGURES,
        "recent_activity": SALES,
    }
    for panel in panels.values():
        assert live_registry.is_subscribable(panel.operation), panel.key
        assert set(panel.refresh_on) == set(
            live_registry.subscribable[panel.operation]
        ), panel.key


def test_the_panels_icons_are_registered_in_the_shell():
    # Registered icons only (an unregistered one paints nothing): the old `trending-up-outline` and
    # `bar-chart-outline` wait in UI-REQUESTS.md.
    assert [panel.icon for panel in sale().widgets] == [
        "ion:cash-outline",
        "ion:receipt-outline",
        "ion:calendar-outline",
        "ion:time-outline",
    ]
    icons = shell_icon_registry()
    for panel in sale().widgets:
        assert f"'{panel.icon.removeprefix('ion:')}'" in icons, panel.icon


def test_its_figures_carry_the_colour_of_their_measure():
    # The same measure keeps the same colour of data on every screen: sales are 1 and tickets 2. The chart and the
    # activity are no figures.
    panels = {panel.key: panel for panel in sale().widgets}
    assert {key: panel.options.get("tone") for key, panel in panels.items()} == {
        "today": 1,
        "tickets_today": 2,
        "last_7_days": None,
        "recent_activity": None,
    }


def test_sales_has_no_setup_steps_nor_bell_counters():
    # The old module declared neither: its module.json has no `setup`, and the old hub's setup_status.rs only
    # listed the core's own steps (apps, business details, printer, team).
    assert (sale().setup, sale().bell) == ([], [])


def test_its_help_window_plays_the_app_s_tour_in_spanish_and_in_english():
    assert sale().help.videos == {"es": "DOqTuM2fCJE", "en": "uFhhYJm3Mr8"}


#: The short video of each task, with the flows it shows: its Spanish and its English one.
TASK_VIDEOS = [
    (("SALE-F01",), "0j9NMnpgXWM", "TALKAH4xCLM"),
    (("SALE-F02",), "6IaIDRuKHzk", "glc7T7Xpyw0"),
    (("SALE-F03",), "4iMjcVUNlGQ", "FjqB1ra8qPQ"),
    (("SALE-F04", "SALE-F05"), "QZIskHcvbx4", "WBdK2Z-XHOQ"),
    (("SALE-F09",), "0z32wqTeTxo", "J7Gam4c_joo"),
    (("SALE-F10",), "pvPGkpDjD0U", "PuYZJC6ix7M"),
    (("SALE-F11",), "gtsNNFvYHIw", "yViCguWhBP8"),
    (("SALE-F13",), "VkHmRSouS8U", "yQGyb_bvMi8"),
    (("SALE-F14",), "kG1MT9VEMjo", "B_-hW7QysXU"),
    (("SALE-F15",), "ADneSwlsnlg", "8vLwV_6ILUQ"),
    (("SALE-F17",), "NjZnHKLUZuo", "vSfuoQaudRw"),
    (("SALE-F05",), "KvYeyeNY-CA", "94FyBhA7QIo"),
    (("SALE-F16",), "pFFSYoohjuk", "_eMbZDJpfyw"),
    (("SALE-F20",), "C0jWNygnU0U", "3IQxiU3BnHU"),
    (("SALE-F20",), "GHkILBVV-Sk", "8IBXwlE-urA"),
    (("SALE-F20",), "gtqSJWbcjQE", "hRnc17QyZPA"),
    (("SALE-F30",), "f2hi4kRxNjY", "VGsi3kyPx_s"),
    (("SALE-F31",), "lzKFSJAT-bc", "GzlfnHMKBx4"),
    (("SALE-F34",), "hGVDzQ5E0E0", "ZsUbgRPTcXs"),
    (("SALE-F35",), "xcjU2omEAI0", "EmgHg4RKKH0"),
    (("SALE-F36",), "vWyct5l3cNE", "j5pACMwpr98"),
    (("SALE-F18",), "yZSiCnFPh8A", "0tmaLgyoP_w"),
    (("SALE-F19",), "fSLSig0-6Mc", "TRR5KOsey3c"),
    (("SALE-F40", "SALE-F41"), "mVJl5E8XDAo", "ocEV6ESKh78"),
    (("SALE-F22",), "inL495Qixcs", "usj-9J4Mc5I"),
    (("SALE-F28",), "ySch12K0kvE", "sTDSe44RBBk"),
    (("SALE-F29",), "YXPwAyex2vU", "c-FdgtLo2gg"),
    (("SALE-F38",), "rMUY0K2Liuc", "ebU9MAaBJR0"),
    (("SALE-F12", "SALE-F42"), "SMaRABzKLgQ", "boesNBQ8SxA"),
    (("SALE-F26",), "1OIOwXvr7r8", "UdLT6tAQOKU"),
]


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_each_task_of_the_help_window_shows_its_short_videos_in_the_person_s_language(language):
    assert help_videos.shown("sale", language) == help_videos.by_task(TASK_VIDEOS, language)
