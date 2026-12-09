"""The expense app: the invoices and receipts a business receives, read by the assistant, confirmed by a person and
summed up in a balance of income and expenses (WORKBOOK.md)."""

from django.utils.translation import gettext_lazy as _
from live.meta import Category, LiveAppConfig, Nav, Widget

from apps.expense.events import EXPENSE_EVENTS
from apps.invoice.events import INVOICE_EVENTS
from apps.invoice.revenue_periods import PERIOD_NAMES


class ExpenseConfig(LiveAppConfig):
    name = "apps.expense"
    label = "expense"
    kind = "app"
    verbose_name = _("Expenses")
    icon = "ion:file-tray-outline"
    category = Category.SALES
    premium = False
    # The app store's texts, which register_apps writes to shared.app.
    summary = _("The invoices and receipts you receive, read for you and checked by you, and your income and expenses.")
    description = _(
        "Expenses keeps the invoices and receipts your suppliers give you. Drop the PDF or take a photo: the "
        "document is read for you and its data proposed, and you check it beside the document and confirm. "
        "Each confirmed expense gets its register number, its supplier and its category, and the balance shows "
        "your income and expenses, the VAT to pay and what you owe your suppliers by month, quarter or year."
    )
    verticals = []
    listed = True
    # The income and the output VAT of the balance are Invoicing's.
    requires = ["invoice"]
    default_auto_field = "django.db.models.BigAutoField"
    # None of its rows travels in an export of the business: what was received and confirmed, and the register counter.
    blueprint_stays = {
        "Supplier": "history",
        "Expense": "history",
        "ExpenseTaxLine": "history",
        "RegistryCounter": "internal",
        "BankStatement": "history",
        "BankCharge": "history",
        "BankChargeRejection": "history",
    }
    permissions = {
        "expense.view": _("View expenses and suppliers"),
        "expense.manage": _("Upload, review, confirm and discard expenses and change suppliers"),
        "expense.view_balance": _("View the balance of income and expenses"),
        "expense.view_bank": _("View the bank charges and statements"),
        "expense.manage_bank": _("Upload and delete bank statements and justify their charges"),
    }
    # Keys are the customer roles as the SaaS sends them (``hub_`` prefix included). Reading a document is the
    # system's (``expense.system``), declared by no role. A bank statement carries more than the expenses (payroll,
    # transfers to people): only the owner and the administrator get the bank.
    role_permissions = {
        "hub_owner": ["expense.*"],
        "hub_admin": ["expense.*"],
        "hub_manager": ["expense.view", "expense.manage", "expense.view_balance"],
        "hub_employee": [],
        "hub_accountant": ["expense.view", "expense.view_balance"],
    }
    # Closed lists no model field holds: the balance's periods.
    choices = {"period": PERIOD_NAMES}
    # The readings that stopped half-way go out again (cron in UTC), only while one is waiting (its ``pending``).
    scheduled_tasks = [
        {
            "name": "resume_readings",
            "operation": "expense.reading.resume_due",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "expense.reading.next_resume",
        }
    ]
    widgets = [
        Widget(
            key="month",
            title=_("Expenses this month"),
            icon="ion:wallet-outline",
            size="md",
            permission="expense.view_balance",
            default=True,
            refresh_on=[*EXPENSE_EVENTS, *INVOICE_EVENTS],
            component="ExpensePanel",
            framed=False,
        )
    ]
    # The folder Files shows read-only: each confirmed expense's document, by year and kind.
    files_folder = {"name": _("Expenses"), "list": "expense.folder.list", "permission": "expense.view"}
    # The first entry carries the app's icon: «My apps» shows it and opens the app there.
    navigation = [
        Nav("dashboard", _("Dashboard"), "ion:file-tray-outline", "/expense/dashboard", permission="expense.view"),
        Nav("expenses", _("Expenses"), "ion:receipt-outline", "/expense/expenses", permission="expense.view"),
        Nav("suppliers", _("Suppliers"), "ion:people-outline", "/expense/suppliers", permission="expense.view"),
        Nav("bank", _("Statements"), "ion:card-outline", "/expense/bank", permission="expense.view_bank"),
    ]
