"""The expense app declares its module metadata, its menu, its permissions, what each role gets and its scheduled task."""

from django.apps import apps
from live import assistant as shared
from live.context import OperationContext
from live.meta import Category, LiveAppConfig, Nav, module_configs, permissions_for_role
from live.operations import registry

from apps.expense.tests.test_assistant_open import OPENED
from base import assistant
from base.queries.apps import open_entries
from base.tests.shell_icons import shell_icon_registry


def expense():
    return apps.get_app_config("expense")


def test_expense_is_a_module_that_requires_invoicing():
    config = expense()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.expense"
    assert config.kind == "app"
    assert config in module_configs()
    assert config.requires == ["invoice"]


def test_expense_is_a_free_module_of_the_sales_and_tax_group():
    config = expense()
    assert config.category is Category.SALES
    assert config.premium is False
    assert config.icon == "ion:file-tray-outline"


def test_expense_has_the_store_texts_and_is_listed_with_its_screens():
    config = expense()
    assert str(config.verbose_name) == "Expenses"
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)
    assert config.verticals == []
    assert config.listed is True


def test_permissions():
    assert list(expense().permissions) == [
        "expense.view",
        "expense.manage",
        "expense.view_balance",
        "expense.view_bank",
        "expense.manage_bank",
        "expense.manage_settings",
    ]


def test_roles():
    config = expense()
    every = {
        "expense.view",
        "expense.manage",
        "expense.view_balance",
        "expense.view_bank",
        "expense.manage_bank",
        "expense.manage_settings",
    }
    assert permissions_for_role([config], "hub_owner") == every
    assert permissions_for_role([config], "hub_admin") == every
    # A bank statement carries more than the expenses (payroll, transfers to people): the manager does not get it.
    assert permissions_for_role([config], "hub_manager") == {
        "expense.view",
        "expense.manage",
        "expense.view_balance",
        "expense.manage_settings",
    }
    assert permissions_for_role([config], "hub_employee") == set()
    # The accountant sees the expenses, the suppliers and the balance, and changes nothing.
    assert permissions_for_role([config], "hub_accountant") == {"expense.view", "expense.view_balance"}


def test_the_menu_is_the_expenses_the_suppliers_the_statements_the_dashboard_and_the_settings():
    # The lists come first, as in Invoicing; the Dashboard goes after them, where «Income» goes in Invoicing.
    entries = expense().navigation
    assert all(isinstance(entry, Nav) for entry in entries)
    assert [(entry.id, str(entry.label), entry.icon, entry.path, entry.permission) for entry in entries] == [
        ("expenses", "Expenses", "ion:file-tray-outline", "/expense/expenses", "expense.view"),
        ("suppliers", "Suppliers", "ion:people-outline", "/expense/suppliers", "expense.view"),
        ("bank", "Statements", "ion:card-outline", "/expense/bank", "expense.view_bank"),
        ("dashboard", "Dashboard", "ion:wallet-outline", "/expense/dashboard", "expense.view"),
        ("settings", "Settings", "ion:settings-outline", "/expense/settings", "expense.manage_settings"),
    ]


def test_my_apps_opens_expenses_on_its_list_of_expenses_for_every_role_that_sees_it():
    config = expense()
    for role in ("hub_owner", "hub_admin", "hub_manager", "hub_accountant"):
        ctx = OperationContext(scope=None, actor="ana", permissions=permissions_for_role([config], role))
        assert open_entries(ctx, config)[0].path == "/expense/expenses", role


def test_the_first_menu_entry_carries_the_app_icon_so_my_apps_shows_the_same_one():
    assert expense().navigation[0].icon == expense().icon


def test_each_tab_icon_is_one_the_shell_paints():
    shell = shell_icon_registry()
    for entry in expense().navigation:
        assert f"'{entry.icon.removeprefix('ion:')}':" in shell, entry.icon


def test_the_scheduled_tasks_run_only_while_they_have_work():
    # A reading left half-way is picked up every minute; the period's listing goes to the accountant on its day.
    assert expense().scheduled_tasks == [
        {
            "name": "resume_readings",
            "operation": "expense.reading.resume_due",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "expense.reading.next_resume",
        },
        {
            "name": "send_period_emails",
            "operation": "expense.period_email.send_due",
            "cron": "*/5 * * * *",
            "catch_up": "collapse",
            "pending": "expense.period_email.next_due",
        },
    ]


def test_the_bell_counts_the_unpaid_expenses_falling_due_for_whoever_manages_them():
    from apps.expense.events import EXPENSE_EVENTS, SETTINGS_UPDATED

    [counter] = expense().bell
    assert (counter.key, counter.operation, counter.permission, counter.due) == (
        "payments_due",
        "expense.expense.count_due",
        "expense.manage",
        "earliest",
    )
    assert counter.route == "/expense/expenses?status=unpaid&period=all"
    assert list(counter.refresh_on) == [*EXPENSE_EVENTS, SETTINGS_UPDATED]
    assert (counter.severity, str(counter.label)) == ("warning", "Expenses to pay")
    # A day that starts brings expenses into the reminder's days with no event: the bell reads it again every hour.
    assert expense().bell_refresh_every == {"payments_due": 3600}


def test_files_shows_the_expenses_folder_to_whoever_sees_the_expenses():
    folder = expense().files_folder
    assert str(folder["name"]) == "Expenses"
    assert folder["list"] == "expense.folder.list"
    assert folder["permission"] == "expense.view"


def test_home_has_a_live_panel_for_the_month_and_the_review_queue():
    from apps.expense.events import EXPENSE_EVENTS
    from apps.invoice.events import INVOICE_EVENTS

    [panel] = expense().widgets
    assert (panel.key, panel.component, panel.permission, panel.default) == ("month", "ExpensePanel", "expense.view_balance", True)
    assert panel.refresh_on == [*EXPENSE_EVENTS, *INVOICE_EVENTS]


def expense_operations():
    return {name: op for name, op in registry.items() if name.startswith("expense.")}


def test_the_operations_of_the_app():
    operations = expense_operations()
    assert {name for name, op in operations.items() if op.kind == "query"} == {
        "expense.expense.list",
        "expense.expense.totals",
        "expense.expense.statuses",
        "expense.expense.get",
        "expense.expense.file",
        "expense.supplier.list",
        "expense.supplier.get",
        "expense.balance.summary",
        "expense.balance.breakdown",
        "expense.balance.payable",
        "expense.folder.list",
        "expense.reading.next_resume",
        "expense.charge.list",
        "expense.charge.candidates",
        "expense.charge.summary",
        "expense.statement.list",
        "expense.charge.get",
        "expense.charge.link_check",
        "expense.statement.get",
        "expense.reading.retry_check",
        "expense.settings.get",
        "expense.expense.count_due",
        "expense.period_email.next_due",
    }
    assert {name for name, op in operations.items() if op.kind == "command"} == {
        "expense.expense.upload",
        "expense.expense.update",
        "expense.expense.confirm",
        "expense.expense.discard",
        "expense.expense.mark_paid",
        "expense.supplier.update",
        "expense.reading.start",
        "expense.reading.record",
        "expense.reading.resume_due",
        "expense.reading.retry",
        "expense.statement.import",
        "expense.statement.delete",
        "expense.charge.upload_invoice",
        "expense.charge.mark_not_needed",
        "expense.charge.mark_needed",
        "expense.charge.unmatch",
        "expense.charge.link",
        "expense.charge.match",
        "expense.statement.upload",
        "expense.statement.read_start",
        "expense.statement.record",
        "expense.settings.update",
        "expense.period_email.send_due",
        "expense.period_email.claim",
        "expense.period_email.record",
    }


#: What the assistant does not offer, none of it on a screen: the worker's matching, reading and sending, the bell's
#: count and what its own cards read.
NOT_TOOLS = {
    "expense.charge.get",
    "expense.charge.link_check",
    "expense.charge.match",
    "expense.statement.get",
    "expense.statement.read_start",
    "expense.statement.record",
    "expense.reading.start",
    "expense.reading.record",
    "expense.reading.resume_due",
    "expense.reading.next_resume",
    "expense.reading.retry_check",
    "expense.expense.count_due",
    "expense.period_email.next_due",
    "expense.period_email.send_due",
    "expense.period_email.claim",
    "expense.period_email.record",
}


def test_the_assistant_offers_everything_a_person_does_on_a_screen():
    operations = expense_operations()
    assert {name for name, op in operations.items() if not assistant.tools.is_tool(op)} == NOT_TOOLS


def test_every_tool_tells_the_assistant_what_it_does_and_the_ones_no_screen_opened_how_a_person_asks_for_it():
    for name, op in expense_operations().items():
        if name in NOT_TOOLS:
            continue
        assert shared.description(op).strip(), name
        if name in OPENED:
            # The app's own words bring it (test_assistant_asks.py).
            continue
        assert len(op.ai["asks"]["en"]) >= 2 and len(op.ai["asks"]["es"]) >= 2, name
        if op.kind == "command":
            assert op.ai["risk"] in {"normal", "high"}, name


def test_only_what_deletes_is_a_high_risk_command():
    high = {name for name, op in expense_operations().items() if isinstance(op.ai, dict) and op.ai.get("risk") == "high"}
    assert high == {"expense.expense.discard", "expense.statement.delete"}
