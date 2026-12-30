"""The expense app: the invoices and receipts a business receives, read by the assistant, confirmed by a person and
summed up in a balance of income and expenses (WORKBOOK.md)."""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext_lazy, pgettext_lazy
from live.meta import BellCounter, Category, Help, LiveAppConfig, Nav, Widget

from apps.expense.events import EXPENSE_EVENTS, SETTINGS_UPDATED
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
    # How a person names what the app keeps, whose operations say it in English. «Gasto» goes with its article: alone, it
    # is also «gastar» («sin gastarlo todavía»).
    assistant_synonyms = (
        ("el gasto", "ese gasto", "este gasto", "un gasto", "los gastos", "mis gastos", "en gastos", "a gastos", "expense"),
        ("extracto", "statement"),
        ("cargo del banco", "cargos del banco", "cargo bancario", "cargos bancarios", "bank charge", "bank charges", "charge"),
        ("necesita factura", "lleva factura", "needs no invoice", "needs an invoice", "need"),
        ("vuelve a leer", "volver a leer", "read again", "read it again", "reading"),
        ("en gastos", "a gastos", "a los gastos", "to expenses", "to my expenses", "in expenses", "upload"),
    )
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
        "Settings": "settings",
        "PeriodEmail": "history",
    }
    permissions = {
        "expense.view": _("View expenses and suppliers"),
        "expense.manage": _("Upload, review, confirm and discard expenses and change suppliers"),
        "expense.view_balance": _("View the balance of income and expenses"),
        "expense.view_bank": _("View the bank charges and statements"),
        "expense.manage_bank": _("Upload and delete bank statements and justify their charges"),
        "expense.manage_settings": _("Change the expense settings"),
    }
    # Keys are the customer roles as the SaaS sends them (``hub_`` prefix included). Reading a document is the
    # system's (``expense.system``), declared by no role. A bank statement carries more than the expenses (payroll,
    # transfers to people): only the owner and the administrator get the bank.
    role_permissions = {
        "hub_owner": ["expense.*"],
        "hub_admin": ["expense.*"],
        "hub_manager": ["expense.view", "expense.manage", "expense.view_balance", "expense.manage_settings"],
        "hub_employee": [],
        "hub_accountant": ["expense.view", "expense.view_balance"],
    }
    # Closed lists no model field holds: the balance's periods, what its result is, how a bank charge
    # stands and how a document is shown.
    choices = {
        "charge_status": (
            ("missing", _("Without an invoice")),
            ("matched", _("With an invoice")),
            ("not_needed", _("Needs no invoice")),
        ),
        "preview": (
            ("image", pgettext_lazy("kind of document", "Image")),
            ("pdf", pgettext_lazy("kind of document", "PDF")),
            ("text", pgettext_lazy("kind of document", "Text")),
            ("table", pgettext_lazy("kind of document", "Table")),
            ("json", pgettext_lazy("kind of document", "Data (JSON)")),
            ("audio", pgettext_lazy("kind of document", "Audio")),
            ("video", pgettext_lazy("kind of document", "Video")),
        ),
        "period": PERIOD_NAMES,
        "result_is": (
            ("vat_due_taken_off", _("What the business is left with, the VAT to pay already taken off")),
            ("vat_to_offset_counted", _("What the business is left with, the VAT to offset already counted")),
        ),
    }
    # The readings that stopped half-way go out again (cron in UTC), only while one is waiting (its ``pending``).
    scheduled_tasks = [
        {
            "name": "resume_readings",
            "operation": "expense.reading.resume_due",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "expense.reading.next_resume",
        },
        # The period's listing goes to the accountant on the 1st after it ends (EXPENSE-F18), and an email left
        # half-way is picked up: its ``pending`` says when, in the business's own calendar.
        {
            "name": "send_period_emails",
            "operation": "expense.period_email.send_due",
            "cron": "*/5 * * * *",
            "catch_up": "collapse",
            "pending": "expense.period_email.next_due",
        },
    ]
    # The unpaid expenses falling due within the reminder's days, or overdue (EXPENSE-F19); none while it is off.
    bell = [
        BellCounter(
            key="payments_due",
            operation="expense.expense.count_due",
            route="/expense/expenses?status=unpaid&period=all",
            label=_("Expenses to pay"),
            icon="ion:time-outline",
            permission="expense.manage",
            refresh_on=[*EXPENSE_EVENTS, SETTINGS_UPDATED],
            severity="warning",
            title=ngettext_lazy("%(count)d expense to pay", "%(count)d expenses to pay", "count"),
            body=ngettext_lazy(
                "It falls due soon or is already overdue.",
                "They fall due soon or are already overdue.",
                "count",
            ),
            action_label=_("See the expenses to pay"),
            due="earliest",
        )
    ]
    # A day that starts brings expenses into the reminder's days with no event of the app.
    bell_refresh_every = {"payments_due": 3600}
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
    files_folder = {
        "name": _("Expenses"),
        "opens": _("Open the expense"),
        "list": "expense.folder.list",
        "permission": "expense.view",
    }
    # The first entry carries the app's icon: «My apps» shows it and opens the app there, on the list of expenses.
    navigation = [
        Nav("expenses", _("Expenses"), "ion:file-tray-outline", "/expense/expenses", permission="expense.view"),
        Nav("suppliers", _("Suppliers"), "ion:people-outline", "/expense/suppliers", permission="expense.view"),
        Nav("bank", _("Statements"), "ion:card-outline", "/expense/bank", permission="expense.view_bank"),
        Nav("dashboard", _("Dashboard"), "ion:wallet-outline", "/expense/dashboard", permission="expense.view"),
        Nav("settings", _("Settings"), "ion:settings-outline", "/expense/settings", permission="expense.manage_settings"),
    ]
    help = Help()
